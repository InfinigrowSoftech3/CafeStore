import express from 'express';
import mongoose from 'mongoose';
import Order, { getNextOrderNumber } from '../models/Order.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import Table from '../models/Table.js';
import Counter from '../models/Counter.js';
import Branch from '../models/Branch.js';
import InventoryItem from '../models/InventoryItem.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import Payment from '../models/Payment.js';
import PaymentLedger from '../models/PaymentLedger.js';
import { protect, cashiers, ownerOrManager } from '../middleware/auth.js';
import { generateOrderAccessToken, hashAccessToken } from '../utils/orderSecurity.js';
import { normalizePhoneNumber } from '../utils/phoneNormalizer.js';
import {
  validateInventoryForOrder,
  confirmOrderAndDeduct,
  computeOrderInventoryRequirements,
  computeOrderMappingNeedsOnly,
  syncProductAvailability,
} from '../services/inventoryService.js';
import { formatGstInvoiceNumber } from '../services/gstService.js';
import { calculateOrderPricing } from '../services/pricingService.js';
import { claimCoupon } from '../services/couponService.js';
import { createReceiptData } from '../services/receipt.js';
import { publishNewOrder, publishOrderUpdate } from '../services/liveUpdates.js';
import { awardLoyaltyPoints } from '../services/loyaltyService.js';
import { ensureMainBranch } from './branches.js';
import { withMongoTransaction } from '../utils/mongoTransaction.js';
import { allocateNextSequence } from '../utils/counterAllocator.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';
import { syncTableStatusForOrder, markTableOccupiedFast } from '../services/tableLifecycle.js';
import { handlePaidOrderFulfilment, retryOrderFulfilment } from '../services/fulfilmentService.js';
import Coupon from '../models/Coupon.js';
import { writeAuditLog } from '../services/auditLog.js';
import { getVersionedCache, setVersionedCache, invalidateOrderCaches, coalesceInFlight } from '../utils/cache.js';

const router = express.Router();

// Helper to generate next GST invoice number for tenant (range-batched atomic sequence)
const getNextInvoiceNumber = async (tenantId, prefix = 'INV') => {
  const seq = await allocateNextSequence(tenantId, 'gstInvoiceNumber', { defaultBase: 0 });
  return formatGstInvoiceNumber({
    prefix,
    sequenceNumber: seq,
    date: new Date(),
  });
};

// POST /api/pos/orders — Fast POS Order Creation (Role: Cashier, Manager, Owner)
router.post('/orders', protect, cashiers, async (req, res, next) => {
  try {
    const {
      tableNumber,
      orderType = 'counter',
      branchId,
      customer: rawCustomer = {},
      items: rawItems,
      paymentMethod = 'cash',
      splitPayments = [],
      couponCode: rawCoupon,
      manualDiscount = 0,
      discountReason = '',
      managerApproval = null,
      customerGstin = '',
      notes = '',
      tenderedAmount = null,
      externalPaymentReference = '',
      station = 'POS-01',
      syncId,
    } = req.body || {};

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({ error: 'At least one item is required.' });
    }

    if (rawItems.length > 100) {
      return res.status(400).json({ error: 'Order cannot contain more than 100 items.' });
    }

    // 1. Idempotency check scoped to authenticated tenant
    const idempotencyKey = req.headers['idempotency-key'] || req.body?.idempotencyKey || syncId;
    if (idempotencyKey) {
      const existing = await Order.findOne({
        tenantId: req.tenantId,
        $or: [
          { 'posMetadata.offlineSyncId': idempotencyKey },
          { 'posMetadata.idempotencyKey': idempotencyKey },
          { idempotencyKey },
        ],
      });
      if (existing) {
        const receipt = await createReceiptData({
          orders: [existing],
          tableNumber: existing.tableNumber,
          tenantSettings: req.tenant?.settings,
        });
        return res.status(200).json({ success: true, order: existing, receipt, duplicate: true });
      }
    }

    // 2. Branch resolution and validation
    let effectiveBranchId = branchId || req.headers['x-branch-id'] || req.headers['X-Branch-Id'];
    if (effectiveBranchId) {
      if (!mongoose.isValidObjectId(effectiveBranchId)) {
        return res.status(400).json({ error: 'Invalid branch ID format.' });
      }
      const branchDoc = await Branch.findOne({ _id: effectiveBranchId, tenantId: req.tenantId, active: true });
      if (!branchDoc) {
        return res.status(400).json({ error: 'Branch does not exist or is inactive for this café.' });
      }
    } else {
      const cachedMainBranch = await getVersionedCache('mainBranch', req.tenantId, 'id', 60);
      if (cachedMainBranch) {
        effectiveBranchId = cachedMainBranch;
      } else {
        effectiveBranchId = await coalesceInFlight(`mainBranch:${String(req.tenantId)}`, async () => {
          const mainBranch = await ensureMainBranch(req.tenantId, req.tenant?.name);
          const id = mainBranch?._id;
          if (id) {
            await setVersionedCache('mainBranch', req.tenantId, 'id', id, 60);
          }
          return id;
        });
      }
    }

    // 3. Validate Table number syntax synchronously
    let resolvedTableNumber = 0;
    let dineInTableNum = null;
    if (orderType === 'dine_in') {
      if (tableNumber === undefined || tableNumber === null || tableNumber === '') {
        return res.status(400).json({ error: 'Table number is required for Dine-in orders.' });
      }
      const num = Number(tableNumber);
      if (!Number.isInteger(num) || num <= 0) {
        return res.status(400).json({ error: 'Table number must be a positive integer.' });
      }
      dineInTableNum = num;
      resolvedTableNumber = num;
    }

    // 4. Customer details normalization
    const rawCustomerPhone = String(rawCustomer.phone || '').trim();
    const normalizedCustomerPhone = rawCustomerPhone ? normalizePhoneNumber(rawCustomerPhone) : null;
    const customerPhone = normalizedCustomerPhone || '9999999999';
    const hasNamedCustomer = Boolean(
      rawCustomerPhone &&
      customerPhone &&
      customerPhone !== '9999999999' &&
      customerPhone !== '+919999999999'
    );
    const customerName = String(rawCustomer.name || 'Walk-in Customer').trim().slice(0, 100);
    const customerEmail = String(rawCustomer.email || '').trim().toLowerCase().slice(0, 150);

    // 5. Parallelize Table lookup & shared server-side pricing engine
    const [tableDoc, pricing] = await Promise.all([
      dineInTableNum
        ? Table.findOne({ tableNumber: dineInTableNum, tenantId: req.tenantId, active: true }).lean()
        : Promise.resolve(null),
      calculateOrderPricing({
        items: rawItems,
        tenant: req.tenant,
        tenantId: req.tenantId,
        customerGstin,
        manualDiscount,
        discountReason,
        couponCode: rawCoupon,
        actor: req.user,
        managerApproval,
      }),
    ]);

    if (dineInTableNum) {
      if (!tableDoc) {
        return res.status(400).json({ error: `Table ${dineInTableNum} does not exist or is inactive for this café.` });
      }
      if (tableDoc.status === 'DISABLED') {
        return res.status(400).json({ error: `Table ${dineInTableNum} is currently disabled.` });
      }
      if (effectiveBranchId && tableDoc.branchId && String(tableDoc.branchId) !== String(effectiveBranchId)) {
        return res.status(400).json({ error: `Table ${dineInTableNum} belongs to a different branch.` });
      }
    }

    const {
      validatedItems,
      subtotal,
      discount,
      discountDetails,
      coupon,
      cleanCoupon,
      taxableAmount,
      taxRate,
      tax,
      total,
      gstBreakdown,
      currency,
    } = pricing;

    // 6. Compute inventory mapping requirements from cache; only pre-query InventoryItem stock for multi-ingredient/named/unpaid orders
    const mappingNeedsMap = await computeOrderMappingNeedsOnly(validatedItems, req.tenantId);
    const useFastSingleStockPath =
      ['cash', 'upi', 'card', 'split'].includes(paymentMethod) &&
      !hasNamedCustomer &&
      mappingNeedsMap.size <= 1;

    let requiredMap = mappingNeedsMap;
    if (!useFastSingleStockPath && mappingNeedsMap.size > 0) {
      const computed = await computeOrderInventoryRequirements(validatedItems, req.tenantId);
      requiredMap = computed.requiredMap;
      if (computed.errors.length > 0) {
        return res.status(409).json({
          error: 'Insufficient inventory for some items.',
          code: 'INVENTORY_INSUFFICIENT',
          details: computed.errors,
        });
      }
    }

    // 7. Payment validation & cashier attestation
    const validPaymentMethods = ['cash', 'upi', 'card', 'split', 'razorpay', 'pending'];
    if (!validPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({ error: `Invalid payment method: ${paymentMethod}` });
    }

    const sendToKitchen = Boolean(
      req.body?.sendToKitchen || req.body?.sendToKds || paymentMethod === 'pending'
    );

    let isPaid = false;
    let paymentStatus = 'pending';
    let orderStatus = 'pending';
    let cashVerificationStatus = 'not_required';
    let cashierAttestation = null;
    let externalTerminalAttestation = null;
    let splitSettlement = null;

    if (paymentMethod === 'pending') {
      isPaid = false;
      paymentStatus = 'pending';
      orderStatus = 'confirmed';
    } else if (paymentMethod === 'cash') {
      // Authenticated cashier confirms cash received
      isPaid = true;
      paymentStatus = 'paid';
      cashVerificationStatus = 'confirmed';
      orderStatus = 'completed';

      const numTendered = (tenderedAmount !== null && tenderedAmount !== undefined)
        ? Number(tenderedAmount)
        : total;
      if (Number.isFinite(numTendered) && numTendered < total) {
        return res.status(400).json({
          error: `Tendered amount (₹${numTendered}) cannot be less than order total (₹${total}).`,
        });
      }
      const changeAmount = Number.isFinite(numTendered)
        ? Number(Math.max(0, numTendered - total).toFixed(2))
        : 0;

      cashierAttestation = {
        attestedBy: req.user._id,
        attestedByName: req.user.name,
        attestedAt: new Date(),
        tenderedAmount: Number.isFinite(numTendered) ? numTendered : total,
        changeAmount,
      };
    } else if (paymentMethod === 'upi' || paymentMethod === 'card') {
      // External POS terminal settlement
      isPaid = true;
      paymentStatus = 'paid';
      cashVerificationStatus = 'not_required';
      orderStatus = 'completed';
      const reference = String(
        externalPaymentReference || req.body?.reference || `POS-${paymentMethod.toUpperCase()}-${Date.now()}`
      ).trim().slice(0, 100);

      externalTerminalAttestation = {
        attestedBy: req.user._id,
        attestedByName: req.user.name,
        attestedAt: new Date(),
        method: paymentMethod,
        reference,
        verifiedBy: 'cashier_terminal_attestation',
      };
    } else if (paymentMethod === 'split') {
      // Split payments validation
      if (!Array.isArray(splitPayments) || splitPayments.length < 2) {
        return res.status(400).json({ error: 'Split payments must include at least two payment components.' });
      }

      let splitSum = 0;
      for (const split of splitPayments) {
        if (!split || typeof split !== 'object') {
          return res.status(400).json({ error: 'Invalid split payment component.' });
        }
        if (!['cash', 'upi', 'card'].includes(split.method)) {
          return res.status(400).json({ error: `Unsupported split payment method: ${split.method}` });
        }
        const amt = Number(split.amount);
        if (!Number.isFinite(amt) || amt <= 0) {
          return res.status(400).json({ error: 'Each split payment amount must be greater than zero.' });
        }
        splitSum = Number((splitSum + amt).toFixed(2));
      }

      if (Math.abs(splitSum - total) > 0.05) {
        return res.status(400).json({
          error: `Split payment total (₹${splitSum}) does not match amount due (₹${total}).`,
          details: { splitSum, orderTotal: total },
        });
      }

      isPaid = true;
      paymentStatus = 'paid';
      cashVerificationStatus = splitPayments.some(s => s.method === 'cash') ? 'confirmed' : 'not_required';
      orderStatus = 'completed';
      splitSettlement = {
        settledBy: req.user._id,
        settledByName: req.user.name,
        settledAt: new Date(),
        splits: splitPayments,
      };
    } else if (paymentMethod === 'razorpay') {
      // Integrated gateway: cannot mark paid at POS creation; awaits webhook/verification
      isPaid = false;
      paymentStatus = 'pending';
      orderStatus = 'pending';
    }

    // 8. Pre-allocate orderNumber + GST invoice number in parallel BEFORE opening snapshot transaction
    const gstPrefix = req.tenant?.settings?.gstSettings?.invoicePrefix || 'INV';
    const [preAllocatedOrderNumber, invoiceNumber] = await Promise.all([
      getNextOrderNumber(req.tenantId),
      isPaid ? getNextInvoiceNumber(req.tenantId, gstPrefix) : Promise.resolve(''),
    ]);
    const invoiceDate = isPaid ? new Date() : null;

    // 9. Receipt access token
    const accessToken = generateOrderAccessToken();
    const accessTokenHash = hashAccessToken(accessToken);

    // 10. Create Order in MongoDB
    let order;
    const orderDocPayload = {
      orderNumber: preAllocatedOrderNumber,
      tenantId: req.tenantId,
      branchId: effectiveBranchId,
      orderType,
      tableNumber: resolvedTableNumber,
      customer: {
        name: customerName,
        phone: customerPhone,
        email: customerEmail,
        marketingConsent: Boolean(rawCustomer.marketingConsent),
      },
      items: validatedItems.map(item => ({
        product: item.product,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image || '',
        kitchenStation: item.kitchenStation || 'KITCHEN',
        status: sendToKitchen ? 'accepted' : (isPaid ? 'completed' : 'pending'),
        statusUpdatedAt: new Date(),
        statusUpdatedBy: req.user?._id || null,
        addons: item.addons || [],
        variant: item.variant || null,
        specialInstructions: item.specialInstructions || '',
        itemTotal: item.itemTotal,
      })),
      subtotal,
      discount,
      discountDetails,
      couponCode: cleanCoupon || '',
      tax,
      total,
      taxRate,
      currency,
      gstDetails: {
        invoiceNumber,
        invoiceDate,
        customerGstin,
        cgst: gstBreakdown.cgst,
        sgst: gstBreakdown.sgst,
        igst: gstBreakdown.igst,
        taxableAmount,
      },
      paymentMethod,
      splitPayments: Array.isArray(splitPayments) ? splitPayments : [],
      paymentStatus,
      paymentVerifiedAt: isPaid ? new Date() : null,
      cashVerificationStatus,
      orderStatus: sendToKitchen ? 'confirmed' : (isPaid ? 'pending' : orderStatus),
      fulfilmentStatus: 'pending',
      inventoryProcessed: false,
      inventoryProcessingStatus: 'pending',
      statusHistory: [{
        status: sendToKitchen ? 'confirmed' : orderStatus,
        changedAt: new Date(),
        changedBy: req.user?._id,
        reason: sendToKitchen
          ? (isPaid ? `POS order paid (${paymentMethod.toUpperCase()}) and sent to kitchen` : 'POS order sent to kitchen (payment pending)')
          : (isPaid ? `POS settlement via ${paymentMethod.toUpperCase()}` : 'POS order placed'),
      }],
      notes: String(notes || '').trim().slice(0, 500),
      posMetadata: {
        cashierId: req.user?._id,
        cashierName: req.user?.name,
        station,
        offlineSynced: Boolean(syncId),
        offlineSyncId: syncId || '',
        idempotencyKey: idempotencyKey || '',
        isHeld: false,
        cashierAttestation,
        externalTerminalAttestation,
        splitSettlement,
      },
      accessTokenHash,
    };

    // Fast path for synchronous paid counter walk-in orders with 0 or 1 mapped ingredient:
    // Atomic single-document conditional $inc BEFORE inserting Order -> single parallel commit batch
    // (eliminates 2nd Order write, duplicate MenuInventoryMapping query, and sequential payment/ledger waits).
    if (isPaid && !hasNamedCustomer && requiredMap.size <= 1) {
      const nowFast = new Date();
      const preOrderId = new mongoose.Types.ObjectId();
      const prePaymentId = new mongoose.Types.ObjectId();
      let decrementedEntry = null;
      let updatedInvDoc = null;

      if (requiredMap.size === 1) {
        const entry = requiredMap.values().next().value;
        updatedInvDoc = await InventoryItem.findOneAndUpdate(
          {
            _id: entry.invId,
            active: true,
            currentQuantity: { $gte: entry.qtyNeeded },
          },
          { $inc: { currentQuantity: -entry.qtyNeeded } },
          { new: true }
        ).lean();

        if (!updatedInvDoc) {
          const current = await InventoryItem.findById(entry.invId).select('name unit currentQuantity').lean();
          const avail = current ? current.currentQuantity : 0;
          const invName = current?.name || 'mapped ingredient';
          const invUnit = current?.unit || 'units';
          writeAuditLog({
            actor: req.user,
            action: 'pos.order_rejected_insufficient_stock',
            targetType: 'Order',
            targetId: preOrderId,
            details: {
              orderNumber: preAllocatedOrderNumber,
              error: `Insufficient inventory for ${invName}. Only ${avail} units are currently available.`,
              code: 'INSUFFICIENT_STOCK',
            },
            req,
          }).catch(() => {});
          return res.status(409).json({
            success: false,
            code: 'INVENTORY_INSUFFICIENT',
            error: `Insufficient inventory for ${invName}. Only ${avail} units are currently available.`,
            details: {
              inventoryItem: invName,
              available: avail,
              needed: entry.qtyNeeded,
              unit: invUnit,
            },
          });
        }
        decrementedEntry = entry;
      }

      if (coupon) {
        await claimCoupon(coupon).catch(() => {});
      }

      const finalOrderPayload = {
        ...orderDocPayload,
        _id: preOrderId,
        orderStatus: sendToKitchen ? 'confirmed' : 'completed',
        fulfilmentStatus: 'fulfilled',
        fulfilmentUpdatedAt: nowFast,
        fulfilmentError: null,
        inventoryProcessed: true,
        inventoryProcessingStatus: 'processed',
        inventoryProcessedAt: nowFast,
        inventoryError: null,
        createdAt: nowFast,
        updatedAt: nowFast,
      };

      const batchWrites = [
        Order.create([finalOrderPayload]),
        Payment.create([{
          _id: prePaymentId,
          orderId: preOrderId,
          tenantId: req.tenantId,
          idempotencyKey: idempotencyKey || `pos_pay_${preOrderId}`,
          provider: paymentMethod,
          amount: total,
          currency,
          status: 'captured',
          capturedAt: nowFast,
          ledger: [{
            eventType: 'payment_captured',
            amount: total,
            currency,
            gatewayTransactionId: externalTerminalAttestation?.reference || '',
            metadata: {
              settledBy: req.user?._id,
              method: paymentMethod,
              splits: splitPayments,
            },
            timestamp: nowFast,
          }],
        }]),
        PaymentLedger.create([{
          tenantId: req.tenantId,
          paymentId: prePaymentId,
          orderId: preOrderId,
          eventType: 'payment_captured',
          amount: total,
          currency,
          gatewayTransactionId: externalTerminalAttestation?.reference || '',
          reason: `POS ${paymentMethod.toUpperCase()} settlement`,
          metadata: { settledBy: req.user?._id },
          recordedAt: nowFast,
        }]),
      ];

      if (decrementedEntry && updatedInvDoc) {
        const balanceBefore = Number((updatedInvDoc.currentQuantity + decrementedEntry.qtyNeeded).toFixed(6));
        const balanceAfter = Number(updatedInvDoc.currentQuantity.toFixed(6));
        batchWrites.push(
          InventoryTransaction.create([{
            tenantId: req.tenantId,
            inventoryItem: decrementedEntry.invId,
            type: 'order_consumption',
            quantity: -decrementedEntry.qtyNeeded,
            balanceBefore,
            balanceAfter,
            orderId: preOrderId,
            orderItemId: null,
            reference: preAllocatedOrderNumber,
            reason: `Auto-deducted for confirmed order ${preAllocatedOrderNumber}`,
            performedBy: req.user?._id || null,
          }])
        );
      }

      if (orderType === 'dine_in' && resolvedTableNumber) {
        batchWrites.push(markTableOccupiedFast(resolvedTableNumber, req.tenantId));
      }

      try {
        const [createdOrders] = await Promise.all(batchWrites);
        order = createdOrders[0];
        if (updatedInvDoc && decrementedEntry) {
          const crossedLowStock =
            updatedInvDoc.currentQuantity <= Math.max(20, decrementedEntry.qtyNeeded * 5) ||
            updatedInvDoc.currentQuantity <= Number(updatedInvDoc.minimumStock || 0);
          if (crossedLowStock) {
            await syncProductAvailability(validatedItems.map((i) => i.product).filter(Boolean), req.tenantId);
          }
        }
      } catch (fastErr) {
        if (decrementedEntry) {
          await InventoryItem.updateOne(
            { _id: decrementedEntry.invId },
            { $inc: { currentQuantity: decrementedEntry.qtyNeeded } }
          ).catch(() => {});
        }
        await Promise.all([
          Order.deleteOne({ _id: preOrderId }).catch(() => {}),
          Payment.deleteOne({ _id: prePaymentId }).catch(() => {}),
          PaymentLedger.deleteMany({ paymentId: prePaymentId }).catch(() => {}),
          InventoryTransaction.deleteMany({ orderId: preOrderId }).catch(() => {}),
        ]);
        throw fastErr;
      }
    } else {
      if (hasNamedCustomer) {
        await withMongoTransaction(
          async (session) => {
            const created = await Order.create([orderDocPayload], { session });
            order = created[0];
            await Customer.findOneAndUpdate(
              { phone: customerPhone },
              {
                $setOnInsert: { firstOrderAt: new Date(), status: 'active' },
                $set: { name: customerName, email: customerEmail, lastOrderAt: new Date() },
                $inc: { totalOrders: 1, totalSpent: isPaid ? total : 0 },
              },
              { upsert: true, session }
            );
          },
          async () => {
            order = await Order.create(orderDocPayload);
            await Customer.findOneAndUpdate(
              { phone: customerPhone },
              {
                $setOnInsert: { firstOrderAt: new Date(), status: 'active' },
                $set: { name: customerName, email: customerEmail, lastOrderAt: new Date() },
                $inc: { totalOrders: 1, totalSpent: isPaid ? total : 0 },
              },
              { upsert: true }
            );
          }
        );
      } else {
        order = await Order.create(orderDocPayload);
      }

      // Detach ended transaction session from document before downstream reads/serialization
      if (typeof order?.$session === 'function') {
        order.$session(null);
      }

      // Atomically claim coupon if used
      if (coupon) {
        await claimCoupon(coupon).catch(() => {});
      }

      // 11 & 12. Parallelize inventory deduction + payment/ledger persistence + table sync
      const prePaymentId = new mongoose.Types.ObjectId();
      const recordPaymentAndLedger = async () => {
        try {
          await Promise.all([
            Payment.create([{
              _id: prePaymentId,
              orderId: order._id,
              tenantId: req.tenantId,
              idempotencyKey: idempotencyKey || `pos_pay_${order._id}`,
              provider: paymentMethod,
              amount: total,
              currency,
              status: 'captured',
              capturedAt: new Date(),
              ledger: [{
                eventType: 'payment_captured',
                amount: total,
                currency,
                gatewayTransactionId: externalTerminalAttestation?.reference || '',
                metadata: {
                  settledBy: req.user?._id,
                  method: paymentMethod,
                  splits: splitPayments,
                },
                timestamp: new Date(),
              }],
            }]),
            PaymentLedger.create([{
              tenantId: req.tenantId,
              paymentId: prePaymentId,
              orderId: order._id,
              eventType: 'payment_captured',
              amount: total,
              currency,
              gatewayTransactionId: externalTerminalAttestation?.reference || '',
              reason: `POS ${paymentMethod.toUpperCase()} settlement`,
              metadata: { settledBy: req.user?._id },
              recordedAt: new Date(),
            }]),
          ]);
        } catch (payErr) {
          console.warn('[POS] Payment record ledger warning:', payErr.message);
        }
      };

      if (isPaid) {
        try {
          const deductRes = await confirmOrderAndDeduct(order, {
            performedBy: req.user?._id,
            isNewOrder: true,
            precomputedRequiredMap: requiredMap,
            additionalUpdates: {
              orderStatus: sendToKitchen ? 'confirmed' : 'completed',
              fulfilmentStatus: 'fulfilled',
              fulfilmentUpdatedAt: new Date(),
            },
          });
          if (deductRes?.order) {
            order = deductRes.order;
          } else {
            order.orderStatus = sendToKitchen ? 'confirmed' : 'completed';
            order.fulfilmentStatus = 'fulfilled';
            order.inventoryProcessed = true;
            order.inventoryProcessingStatus = 'processed';
            order.inventoryProcessedAt = new Date();
          }
        } catch (stockErr) {
          // Atomic contention rollback: never leave an unfulfilled synchronous POS order marked completed or charged
          await Order.deleteOne({ _id: order._id, tenantId: req.tenantId }).catch(() => {});
          if (hasNamedCustomer) {
            await Customer.updateOne(
              { phone: customerPhone, totalOrders: { $gt: 0 } },
              { $inc: { totalOrders: -1, totalSpent: -total } }
            ).catch(() => {});
          }
          if (coupon) {
            await Coupon.updateOne({ _id: coupon._id, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } }).catch(() => {});
          }
          writeAuditLog({
            actor: req.user,
            action: 'pos.order_rejected_insufficient_stock',
            targetType: 'Order',
            targetId: order._id,
            details: { orderNumber: order.orderNumber, error: stockErr.message, code: stockErr.code || 'INSUFFICIENT_STOCK' },
            req,
          }).catch(() => {});
          return res.status(409).json({
            success: false,
            code: 'INVENTORY_INSUFFICIENT',
            error: stockErr.message || 'Insufficient inventory to complete order.',
            details: stockErr.details || null,
          });
        }

        const postTasks = [recordPaymentAndLedger()];
        if (order.customerId) {
          postTasks.push(awardLoyaltyPoints(order._id));
        }
        if (orderType === 'dine_in' && resolvedTableNumber) {
          postTasks.push(markTableOccupiedFast(resolvedTableNumber, req.tenantId));
        }
        await Promise.all(postTasks);
      } else if (orderType === 'dine_in' && resolvedTableNumber) {
        await markTableOccupiedFast(resolvedTableNumber, req.tenantId);
      }
    }

    invalidateOrderCaches(req.tenantId, { todayOnly: true }).catch(() => {});

    // 13. Audit Log (async non-blocking on hot POS path)
    writeAuditLog({
      actor: req.user,
      action: isPaid ? 'pos.order_created_and_settled' : 'pos.order_created',
      targetType: 'Order',
      targetId: order._id,
      details: {
        orderNumber: order.orderNumber,
        total,
        paymentMethod,
        paymentStatus,
        discount,
        orderType,
      },
      req,
    }).catch(() => {});

    // 14. Live updates broadcast
    try {
      publishNewOrder(order);
    } catch (_err) {
      // Ignore broadcast errors
    }

    // 15. Prepare Receipt response
    const receipt = await createReceiptData({
      orders: [order],
      tableNumber: order.tableNumber,
      tenantSettings: req.tenant?.settings,
      receiptUrl: '',
    });

    return res.status(201).json({
      success: true,
      order,
      receipt,
      accessToken,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/pos/orders/hold — Park / Hold an order (Role: Cashier, Manager, Owner)
router.post('/orders/hold', protect, cashiers, async (req, res, next) => {
  try {
    const {
      tableNumber = 0,
      orderType = 'counter',
      customer = {},
      items: rawItems,
      notes = '',
      manualDiscount = 0,
    } = req.body || {};

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({ error: 'Order must contain items to hold.' });
    }

    const pricing = await calculateOrderPricing({
      items: rawItems,
      tenant: req.tenant,
      tenantId: req.tenantId,
      manualDiscount,
      actor: req.user,
    });

    const accessToken = generateOrderAccessToken();
    const accessTokenHash = hashAccessToken(accessToken);

    const order = await Order.create({
      tenantId: req.tenantId,
      orderType,
      tableNumber: Number(tableNumber) || 0,
      customer: {
        name: customer.name || 'Walk-in Customer',
        phone: customer.phone || '',
      },
      items: pricing.validatedItems,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      tax: pricing.tax,
      total: pricing.total,
      taxRate: pricing.taxRate,
      currency: pricing.currency,
      paymentMethod: 'cash',
      paymentStatus: 'pending',
      orderStatus: 'held',
      inventoryProcessed: false,
      inventoryProcessingStatus: 'pending',
      notes: String(notes || '').trim().slice(0, 500),
      posMetadata: {
        cashierId: req.user?._id,
        isHeld: true,
        heldAt: new Date(),
      },
      accessTokenHash,
    });

    return res.status(201).json({ success: true, order });
  } catch (error) {
    next(error);
  }
});

// GET /api/pos/held-orders — Retrieve all held orders scoped to tenant
router.get('/held-orders', protect, cashiers, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req);
    const filter = { orderStatus: 'held', tenantId: req.tenantId };
    const [heldOrders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);
    return res.json({
      success: true,
      orders: heldOrders,
      pagination: formatPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/pos/held-orders/:id — Delete or dismiss a held order scoped to tenant
router.delete('/held-orders/:id', protect, cashiers, async (req, res, next) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, tenantId: req.tenantId, orderStatus: 'held' });
    if (!order) {
      return res.status(404).json({ error: 'Held order not found.' });
    }
    await Order.deleteOne({ _id: order._id, tenantId: req.tenantId });
    return res.json({ success: true, message: 'Held order cleared.' });
  } catch (error) {
    next(error);
  }
});

// POST /api/pos/orders/:id/pay — Pay & complete an existing order (Role: Cashier, Manager, Owner)
router.post('/orders/:id/pay', protect, cashiers, async (req, res, next) => {
  try {
    const {
      paymentMethod = 'cash',
      splitPayments = [],
      tenderedAmount = null,
      externalPaymentReference = '',
    } = req.body || {};

    const order = await Order.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    if (order.paymentStatus === 'paid') {
      return res.json({ success: true, order, alreadyPaid: true });
    }

    if (order.orderStatus === 'cancelled') {
      return res.status(400).json({ error: 'Cannot settle a cancelled order.' });
    }

    const validPaymentMethods = ['cash', 'upi', 'card', 'split'];
    if (!validPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({ error: `Invalid payment method: ${paymentMethod}` });
    }

    let cashierAttestation = null;
    let externalTerminalAttestation = null;
    let splitSettlement = null;
    let cashVerificationStatus = 'not_required';

    if (paymentMethod === 'cash') {
      cashVerificationStatus = 'confirmed';
      const numTendered = (tenderedAmount !== null && tenderedAmount !== undefined)
        ? Number(tenderedAmount)
        : order.total;
      if (Number.isFinite(numTendered) && numTendered < order.total) {
        return res.status(400).json({
          error: `Tendered amount (₹${numTendered}) cannot be less than order total (₹${order.total}).`,
        });
      }
      const changeAmount = Number.isFinite(numTendered)
        ? Number(Math.max(0, numTendered - order.total).toFixed(2))
        : 0;

      cashierAttestation = {
        attestedBy: req.user._id,
        attestedByName: req.user.name,
        attestedAt: new Date(),
        tenderedAmount: Number.isFinite(numTendered) ? numTendered : order.total,
        changeAmount,
      };
    } else if (paymentMethod === 'upi' || paymentMethod === 'card') {
      const reference = String(
        externalPaymentReference || req.body?.reference || `POS-${paymentMethod.toUpperCase()}-${Date.now()}`
      ).trim().slice(0, 100);

      externalTerminalAttestation = {
        attestedBy: req.user._id,
        attestedByName: req.user.name,
        attestedAt: new Date(),
        method: paymentMethod,
        reference,
        verifiedBy: 'cashier_terminal_attestation',
      };
    } else if (paymentMethod === 'split') {
      if (!Array.isArray(splitPayments) || splitPayments.length < 2) {
        return res.status(400).json({ error: 'Split payments must include at least two payment components.' });
      }
      let splitSum = 0;
      for (const split of splitPayments) {
        if (!split || typeof split !== 'object') {
          return res.status(400).json({ error: 'Invalid split payment component.' });
        }
        if (!['cash', 'upi', 'card'].includes(split.method)) {
          return res.status(400).json({ error: `Unsupported split payment method: ${split.method}` });
        }
        const amt = Number(split.amount);
        if (!Number.isFinite(amt) || amt <= 0) {
          return res.status(400).json({ error: 'Each split payment amount must be greater than zero.' });
        }
        splitSum = Number((splitSum + amt).toFixed(2));
      }

      if (Math.abs(splitSum - order.total) > 0.05) {
        return res.status(400).json({
          error: `Split payment total (₹${splitSum}) does not match order total (₹${order.total}).`,
        });
      }
      cashVerificationStatus = splitPayments.some(s => s.method === 'cash') ? 'confirmed' : 'not_required';
      splitSettlement = {
        settledBy: req.user._id,
        settledByName: req.user.name,
        settledAt: new Date(),
        splits: splitPayments,
      };
    }

    let invoiceNumber = order.gstDetails?.invoiceNumber;
    let invoiceDate = order.gstDetails?.invoiceDate;
    if (!invoiceNumber) {
      const prefix = req.tenant?.settings?.gstSettings?.invoicePrefix || 'INV';
      invoiceNumber = await getNextInvoiceNumber(req.tenantId, prefix);
      invoiceDate = new Date();
    }

    const preserveActiveKitchenStatus =
      ['confirmed', 'preparing', 'ready'].includes(order.orderStatus) &&
      req.body?.preserveOrderStatus !== false;
    const nextOrderStatusOnPay = preserveActiveKitchenStatus ? order.orderStatus : 'pending';

    await Order.updateOne(
      { _id: order._id, tenantId: req.tenantId, paymentStatus: { $ne: 'paid' } },
      {
        $set: {
          paymentMethod,
          splitPayments: Array.isArray(splitPayments) && splitPayments.length > 0 ? splitPayments : order.splitPayments,
          paymentStatus: 'paid',
          paymentVerifiedAt: new Date(),
          orderStatus: nextOrderStatusOnPay,
          fulfilmentStatus: order.fulfilmentStatus === 'fulfilled' ? 'fulfilled' : 'pending',
          cashVerificationStatus,
          'gstDetails.invoiceNumber': invoiceNumber,
          'gstDetails.invoiceDate': invoiceDate,
          'posMetadata.settledBy': req.user._id,
          'posMetadata.settledAt': new Date(),
          'posMetadata.cashierAttestation': cashierAttestation,
          'posMetadata.externalTerminalAttestation': externalTerminalAttestation,
          'posMetadata.splitSettlement': splitSettlement,
        },
        $push: {
          statusHistory: {
            status: preserveActiveKitchenStatus ? order.orderStatus : 'completed',
            previousStatus: order.orderStatus,
            changedAt: new Date(),
            changedBy: req.user?._id,
            reason: `POS payment completed via ${paymentMethod.toUpperCase()}`,
          },
        },
      }
    );

    let updatedOrder = await Order.findOne({ _id: order._id, tenantId: req.tenantId });

    // Deduct inventory & track fulfilment separately — never leave failed fulfilment marked completed
    const fulfilRes = await handlePaidOrderFulfilment(updatedOrder, {
      performedBy: req.user?._id,
      targetCompletedStatus: !preserveActiveKitchenStatus,
      req,
      context: 'pos_pay',
    });
    if (fulfilRes?.order) {
      updatedOrder = fulfilRes.order;
    }
    if (fulfilRes?.fulfilled) {
      await awardLoyaltyPoints(updatedOrder._id);
    }

    // Record/capture Payment and PaymentLedger safely (supports existing pending Payment doc from QR orders)
    try {
      const ledgerEntry = {
        eventType: 'payment_captured',
        amount: updatedOrder.total,
        currency: updatedOrder.currency || 'INR',
        gatewayTransactionId: externalTerminalAttestation?.reference || '',
        metadata: { settledBy: req.user?._id, method: paymentMethod },
        timestamp: new Date(),
      };
      const capturedPayment = await Payment.findOneAndUpdate(
        { orderId: updatedOrder._id },
        {
          $set: {
            provider: paymentMethod,
            amount: updatedOrder.total,
            currency: updatedOrder.currency || 'INR',
            status: 'captured',
            capturedAt: new Date(),
          },
          $setOnInsert: {
            orderId: updatedOrder._id,
            idempotencyKey: `pos_settle_${updatedOrder._id}`,
          },
          $push: { ledger: ledgerEntry },
        },
        { upsert: true, new: true, runValidators: true }
      );

      await PaymentLedger.create([{
        tenantId: req.tenantId,
        paymentId: capturedPayment._id,
        orderId: updatedOrder._id,
        eventType: 'payment_captured',
        amount: updatedOrder.total,
        currency: updatedOrder.currency || 'INR',
        gatewayTransactionId: externalTerminalAttestation?.reference || '',
        reason: `POS ${paymentMethod.toUpperCase()} settlement`,
        metadata: { settledBy: req.user?._id },
        recordedAt: new Date(),
      }]);
    } catch (payErr) {
      console.warn('[POS] Payment record ledger warning on /pay:', payErr.message);
    }

    if (updatedOrder.tableNumber > 0) {
      await syncTableStatusForOrder(updatedOrder.tableNumber, req.tenantId);
    }

    await writeAuditLog({
      actor: req.user,
      action: 'pos.order_settled',
      targetType: 'Order',
      targetId: updatedOrder._id,
      details: {
        orderNumber: updatedOrder.orderNumber,
        total: updatedOrder.total,
        paymentMethod,
      },
      req,
    }).catch(() => {});

    try {
      publishOrderUpdate(updatedOrder);
    } catch (_err) {
      // SSE broadcast failure ignored
    }

    const receipt = await createReceiptData({
      orders: [updatedOrder],
      tableNumber: updatedOrder.tableNumber,
      tenantSettings: req.tenant?.settings,
    });

    return res.json({ success: true, order: updatedOrder, receipt });
  } catch (error) {
    next(error);
  }
});

// POST /api/pos/orders/:id/retry-inventory — Reconcile & retry failed stock deduction (Role: Manager, Owner)
router.post('/orders/:id/retry-inventory', protect, ownerOrManager, async (req, res, next) => {
  try {
    const result = await retryOrderFulfilment(req.params.id, {
      tenantId: req.tenantId,
      performedBy: req.user._id,
      promoteCompletedForPos: true,
      req,
    });
    return res.json(result);
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(404).json({ error: err.message });
    }
    return res.status(400).json({
      error: `Inventory deduction failed: ${err.message}`,
      code: err.code || 'INSUFFICIENT_STOCK',
      details: err.details,
    });
  }
});

// POST /api/pos/sync — Bulk Sync for Offline Orders from IndexedDB (Role: Cashier, Manager, Owner)
router.post('/sync', protect, cashiers, async (req, res, next) => {
  try {
    const { orders = [] } = req.body || {};
    if (!Array.isArray(orders)) {
      return res.status(400).json({ error: 'Orders payload must be an array.' });
    }

    if (orders.length > 50) {
      return res.status(400).json({ error: 'Sync batch size cannot exceed 50 orders per request.' });
    }

    if (orders.length === 0) {
      return res.json({ success: true, synced: [], failed: [] });
    }

    const synced = [];
    const failed = [];

    for (const item of orders) {
      const syncId = item.syncId || item.idempotencyKey;
      if (!syncId || typeof syncId !== 'string') {
        failed.push({
          syncId: 'unknown',
          code: 'MISSING_SYNC_ID',
          error: 'Missing or invalid syncId.',
        });
        continue;
      }

      try {
        // Scoped idempotency lookup by authenticated tenant
        const existing = await Order.findOne({
          tenantId: req.tenantId,
          $or: [
            { 'posMetadata.offlineSyncId': syncId },
            { idempotencyKey: syncId },
          ],
        });

        if (existing) {
          synced.push({
            syncId,
            orderId: existing._id,
            orderNumber: existing.orderNumber,
            alreadySynced: true,
            status: existing.orderStatus,
            paymentStatus: existing.paymentStatus,
          });
          continue;
        }

        // Validate items presence
        if (!Array.isArray(item.items) || item.items.length === 0) {
          failed.push({
            syncId,
            code: 'EMPTY_ITEMS',
            error: 'Order must contain at least one item.',
          });
          continue;
        }

        // Recalculate price, tax, discount, coupon using shared pricing engine
        const pricing = await calculateOrderPricing({
          items: item.items,
          tenant: req.tenant,
          tenantId: req.tenantId,
          customerGstin: item.customerGstin || '',
          manualDiscount: item.manualDiscount || item.discount || 0,
          discountReason: item.discountReason || 'Offline Order Discount',
          couponCode: item.couponCode || '',
          actor: req.user,
        });

        const {
          validatedItems,
          subtotal,
          discount,
          discountDetails,
          cleanCoupon,
          taxableAmount,
          taxRate,
          tax,
          total,
          gstBreakdown,
          currency,
        } = pricing;

        // Resolve table if dine_in
        let resolvedTableNumber = 0;
        if (item.orderType === 'dine_in') {
          const num = Number(item.tableNumber);
          if (Number.isInteger(num) && num > 0) {
            const tableDoc = await Table.findOne({ tableNumber: num, tenantId: req.tenantId, active: true });
            if (tableDoc && tableDoc.status !== 'DISABLED') {
              resolvedTableNumber = num;
            }
          }
        }

        // Offline payment handling:
        // Electronic payments (UPI, Card, Razorpay) offline are NOT independently verified;
        // they must require terminal reconciliation.
        // Cash payment requires cashier attestation or drawer reconciliation.
        let paymentStatus = 'pending';
        let cashVerificationStatus = 'not_required';
        let reconciliationRequired = false;
        let reconciliationReason = '';
        let invoiceNumber = '';
        let invoiceDate = null;

        const intendedMethod = ['cash', 'upi', 'card', 'split'].includes(item.paymentMethod)
          ? item.paymentMethod
          : 'cash';

        if (intendedMethod === 'cash') {
          // If cashier explicitly attested cash collection offline
          const isAttested = item.cashierAttestation?.confirmed || Boolean(item.cashierId) || Boolean(req.user?._id);
          if (isAttested) {
            paymentStatus = 'paid';
            cashVerificationStatus = 'confirmed';
            reconciliationRequired = false;
            const prefix = req.tenant?.settings?.gstSettings?.invoicePrefix || 'INV';
            invoiceNumber = await getNextInvoiceNumber(req.tenantId, prefix);
            invoiceDate = new Date();
          } else {
            paymentStatus = 'pending';
            cashVerificationStatus = 'pending';
            reconciliationRequired = true;
            reconciliationReason = 'Offline cash collection requires drawer reconciliation';
          }
        } else {
          // Electronic UPI / Card / Gateway offline
          paymentStatus = 'pending';
          reconciliationRequired = true;
          reconciliationReason = `Offline ${intendedMethod.toUpperCase()} requires terminal settlement confirmation`;
        }

        const accessToken = generateOrderAccessToken();
        const accessTokenHash = hashAccessToken(accessToken);

        const syncBranchId = item.branchId || req.headers['x-branch-id'] || null;
        const order = await Order.create({
          tenantId: req.tenantId,
          ...(syncBranchId && mongoose.isValidObjectId(syncBranchId) ? { branchId: syncBranchId } : {}),
          orderType: item.orderType || 'counter',
          tableNumber: resolvedTableNumber,
          customer: {
            name: String(item.customer?.name || 'Walk-in Customer').trim().slice(0, 100),
            phone: normalizePhoneNumber(item.customer?.phone || '9999999999') || '9999999999',
            email: String(item.customer?.email || '').trim().toLowerCase().slice(0, 150),
          },
          items: validatedItems,
          subtotal,
          discount,
          discountDetails,
          couponCode: cleanCoupon || '',
          tax,
          total,
          taxRate,
          currency,
          gstDetails: {
            invoiceNumber,
            invoiceDate,
            customerGstin: String(item.customerGstin || '').trim().toUpperCase(),
            cgst: gstBreakdown.cgst,
            sgst: gstBreakdown.sgst,
            igst: gstBreakdown.igst,
            taxableAmount,
          },
          paymentMethod: intendedMethod,
          paymentStatus,
          cashVerificationStatus,
          orderStatus: paymentStatus === 'paid' ? 'pending' : 'confirmed',
          fulfilmentStatus: 'pending',
          inventoryProcessed: false,
          inventoryProcessingStatus: 'pending',
          paymentReconciliationStatus: reconciliationRequired ? 'reconciliation_required' : 'not_required',
          reconciliationNotes: reconciliationReason,
          posMetadata: {
            cashierId: req.user?._id,
            cashierName: req.user?.name,
            offlineSynced: true,
            offlineSyncId: syncId,
            reconciliationRequired,
            reconciliationReason,
          },
          accessTokenHash,
        });

        // Deduct inventory if marked paid via shared fulfilment recovery handler
        if (paymentStatus === 'paid') {
          const syncFulfil = await handlePaidOrderFulfilment(order, {
            performedBy: req.user?._id,
            targetCompletedStatus: true,
            req,
            context: 'pos_offline_sync',
          });
          if (syncFulfil?.order) {
            order.orderStatus = syncFulfil.order.orderStatus;
            order.fulfilmentStatus = syncFulfil.order.fulfilmentStatus;
            order.inventoryProcessed = syncFulfil.order.inventoryProcessed;
            order.inventoryProcessingStatus = syncFulfil.order.inventoryProcessingStatus;
          }
        }

        if (order.tableNumber > 0) {
          await syncTableStatusForOrder(order.tableNumber, req.tenantId).catch(() => {});
        }

        await writeAuditLog({
          actor: req.user,
          action: 'pos.offline_order_synced',
          targetType: 'Order',
          targetId: order._id,
          details: {
            syncId,
            orderNumber: order.orderNumber,
            total,
            paymentStatus,
            reconciliationRequired,
          },
          req,
        }).catch(() => {});

        try {
          publishNewOrder(order);
        } catch {
          // Ignore live broadcast errors on sync
        }

        synced.push({
          syncId,
          orderId: order._id,
          orderNumber: order.orderNumber,
          paymentStatus: order.paymentStatus,
          reconciliationRequired,
        });
      } catch (err) {
        // Return safe error response without echoing sensitive customer or internal data
        failed.push({
          syncId,
          code: err.code || 'SYNC_ERROR',
          error: err.message || 'Failed to synchronize offline order.',
        });
      }
    }

    return res.json({ success: true, synced, failed });
  } catch (error) {
    next(error);
  }
});

// GET /api/pos/recent — Recent POS Orders scoped to tenant
router.get('/recent', protect, cashiers, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req, 20, 100);
    const filter = { tenantId: req.tenantId };
    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);
    return res.json({
      success: true,
      orders,
      pagination: formatPagination(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
