import express from 'express';
import mongoose from 'mongoose';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Expense from '../models/Expense.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import Branch from '../models/Branch.js';
import { ownerOrManager, protect } from '../middleware/auth.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';
import { getVersionedCache, setVersionedCache, coalesceInFlight, serveVersionedJson } from '../utils/cache.js';

const router = express.Router();

const resolveReportRange = (query) => {
  const now = new Date();
  const from = query.from ? new Date(`${query.from}T00:00:00.000`) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = query.to ? new Date(`${query.to}T23:59:59.999`) : now;
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) return null;
  if ((to - from) > 366 * 24 * 60 * 60 * 1000) return null;
  return { from, to };
};

const csvCell = (value) => {
  const safe = String(value ?? '').replace(/^[=+@-]/, "'$&").replace(/"/g, '""');
  return `"${safe}"`;
};

const loadPaidOrders = async (range, branchId = null) => {
  const query = {
    paymentStatus: 'paid',
    createdAt: { $gte: range.from, $lte: range.to },
  };
  if (branchId && mongoose.isValidObjectId(branchId)) {
    query.branchId = branchId;
  }

  if (await Order.countDocuments(query) > 100000) {
    const error = new Error('Report exceeds 100,000 orders; choose a shorter date range.');
    error.status = 413;
    throw error;
  }

  return Order.find(query)
    .select('orderNumber createdAt tableNumber branchId customer items subtotal discount couponCode tax total paymentMethod paymentStatus')
    .sort({ createdAt: 1 })
    .lean();
};

// GET /api/analytics/exports/sales.csv
router.get('/exports/sales.csv', protect, ownerOrManager, async (req, res) => {
  try {
    const range = resolveReportRange(req.query);
    if (!range) return res.status(400).json({ error: 'Provide a valid date range of at most 366 days.' });
    const orders = await loadPaidOrders(range, req.query.branchId);
    const headers = ['Order', 'Date', 'Customer', 'Phone', 'Table', 'Items', 'Payment', 'Subtotal', 'Discount', 'Coupon', 'Tax', 'Total'];
    const rows = orders.map((order) => [
      order.orderNumber,
      order.createdAt.toISOString(),
      order.customer?.name,
      order.customer?.phone,
      order.tableNumber,
      order.items?.map((item) => `${item.name} x${item.quantity}`).join('; '),
      order.paymentMethod,
      order.subtotal,
      order.discount || 0,
      order.couponCode || '',
      order.tax,
      order.total,
    ]);
    const tenantSlug = String(req.tenant?.slug || 'cafe').replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${tenantSlug}-sales-${range.from.toISOString().slice(0, 10)}.csv"`,
    });
    return res.send([headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n'));
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.status ? error.message : 'Failed to export sales.' });
  }
});

// GET /api/analytics/reports/gst
router.get('/reports/gst', protect, ownerOrManager, async (req, res) => {
  try {
    const range = resolveReportRange(req.query);
    if (!range) return res.status(400).json({ error: 'Provide a valid date range of at most 366 days.' });
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });

    const match = {
      paymentStatus: 'paid',
      createdAt: { $gte: range.from, $lte: range.to },
    };
    if (req.query.branchId && mongoose.isValidObjectId(req.query.branchId)) {
      match.branchId = new mongoose.Types.ObjectId(req.query.branchId);
    }

    const [aggResult, paginatedOrders, totalCount] = await Promise.all([
      Order.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            orders: { $sum: 1 },
            taxableValue: { $sum: { $subtract: [{ $ifNull: ['$subtotal', 0] }, { $ifNull: ['$discount', 0] }] } },
            totalTax: { $sum: { $ifNull: ['$tax', 0] } },
            invoiceValue: { $sum: { $ifNull: ['$total', 0] } },
          },
        },
      ]),
      Order.find(match)
        .select('orderNumber createdAt subtotal discount tax total')
        .sort({ createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(match),
    ]);

    const rawTotals = aggResult[0] || { orders: 0, taxableValue: 0, totalTax: 0, invoiceValue: 0 };
    const totalTax = Number((rawTotals.totalTax || 0).toFixed(2));
    const cgst = Number((Math.round(totalTax / 2 * 100) / 100).toFixed(2));
    const sgst = Number((totalTax - cgst).toFixed(2));

    const totals = {
      orders: rawTotals.orders || 0,
      taxableValue: Number((rawTotals.taxableValue || 0).toFixed(2)),
      cgst,
      sgst,
      totalTax,
      invoiceValue: Number((rawTotals.invoiceValue || 0).toFixed(2)),
    };

    const gstRate = Number(req.tenant?.settings?.taxRate ?? 5);
    return res.json({
      range,
      gstRate,
      totals,
      orders: paginatedOrders.map((order) => ({
        orderNumber: order.orderNumber,
        date: order.createdAt,
        taxableValue: Number(((order.subtotal || 0) - (order.discount || 0)).toFixed(2)),
        discount: order.discount || 0,
        cgst: Number(((order.tax || 0) / 2).toFixed(2)),
        sgst: Number(((order.tax || 0) - Number(((order.tax || 0) / 2).toFixed(2))).toFixed(2)),
        tax: order.tax,
        invoiceValue: order.total,
      })),
      pagination: formatPagination(page, limit, totalCount),
    });
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.status ? error.message : 'Failed to generate GST report.' });
  }
});

// GET /api/analytics/reports/gst.csv
router.get('/reports/gst.csv', protect, ownerOrManager, async (req, res) => {
  try {
    const range = resolveReportRange(req.query);
    if (!range) return res.status(400).json({ error: 'Provide a valid date range of at most 366 days.' });
    const orders = await loadPaidOrders(range, req.query.branchId);
    const tenantGstin = req.tenant?.settings?.gstNumber || req.tenant?.settings?.gstSettings?.gstin || process.env.GSTIN || '';
    const tenantSlug = String(req.tenant?.slug || 'cafe').replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
    const headers = ['Invoice', 'Date', 'GSTIN', 'Taxable Value', 'CGST 2.5%', 'SGST 2.5%', 'Total GST', 'Invoice Value'];
    const rows = orders.map((order) => [
      order.orderNumber,
      order.createdAt.toISOString(),
      tenantGstin,
      Number((order.subtotal - (order.discount || 0)).toFixed(2)),
      Number((order.tax / 2).toFixed(2)),
      Number((order.tax - Number((order.tax / 2).toFixed(2))).toFixed(2)),
      order.tax,
      order.total,
    ]);
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${tenantSlug}-gst-${range.from.toISOString().slice(0, 10)}.csv"`,
    });
    return res.send([headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n'));
  } catch (error) {
    return res.status(error.status || 500).json({ error: error.status ? error.message : 'Failed to export GST report.' });
  }
});

// GET /api/analytics/business-report — MongoDB-aggregated business report (zero full-collection memory load)
router.get('/business-report', protect, ownerOrManager, async (req, res) => {
  try {
    const range = resolveReportRange(req.query);
    if (!range) return res.status(400).json({ error: 'Provide a valid date range of at most 366 days.' });

    const branchFilter = {};
    if (req.query.branchId && mongoose.isValidObjectId(req.query.branchId)) {
      branchFilter.branchId = new mongoose.Types.ObjectId(req.query.branchId);
    }

    const paidMatch = {
      ...branchFilter,
      paymentStatus: 'paid',
      createdAt: { $gte: range.from, $lte: range.to },
    };

    const [
      orderFacets,
      refundedAgg,
      expenseAgg,
      invAgg,
      allBranches,
    ] = await Promise.all([
      Order.aggregate([
        { $match: paidMatch },
        {
          $facet: {
            kpis: [
              {
                $group: {
                  _id: null,
                  totalOrders: { $sum: 1 },
                  grossRevenue: { $sum: { $ifNull: ['$subtotal', 0] } },
                  totalDiscounts: { $sum: { $ifNull: ['$discount', 0] } },
                  totalTaxes: { $sum: { $ifNull: ['$tax', 0] } },
                },
              },
            ],
            paymentBreakdown: [
              {
                $group: {
                  _id: { $ifNull: ['$paymentMethod', 'cash'] },
                  count: { $sum: 1 },
                  amount: { $sum: { $ifNull: ['$total', 0] } },
                },
              },
            ],
            products: [
              { $unwind: '$items' },
              {
                $group: {
                  _id: { $ifNull: ['$items.name', 'Unknown Item'] },
                  quantity: { $sum: { $ifNull: ['$items.quantity', 1] } },
                  revenue: { $sum: { $ifNull: ['$items.itemTotal', 0] } },
                },
              },
              { $sort: { quantity: -1 } },
            ],
            branchOrders: [
              {
                $group: {
                  _id: '$branchId',
                  orders: { $sum: 1 },
                  revenue: { $sum: { $ifNull: ['$total', 0] } },
                },
              },
            ],
          },
        },
      ]),
      Order.aggregate([
        {
          $match: {
            ...branchFilter,
            paymentStatus: 'refunded',
            createdAt: { $gte: range.from, $lte: range.to },
          },
        },
        {
          $group: {
            _id: null,
            refundsCount: { $sum: 1 },
            totalRefunds: { $sum: { $ifNull: ['$total', 0] } },
          },
        },
      ]),
      Expense.aggregate([
        {
          $match: {
            ...(branchFilter.branchId ? { branchId: branchFilter.branchId } : {}),
            date: { $gte: range.from, $lte: range.to },
          },
        },
        { $group: { _id: null, totalExpenses: { $sum: { $ifNull: ['$amount', 0] } } } },
      ]),
      InventoryTransaction.aggregate([
        {
          $match: {
            type: { $in: ['order_consumption', 'waste', 'damaged', 'expired'] },
            createdAt: { $gte: range.from, $lte: range.to },
          },
        },
        {
          $lookup: {
            from: 'inventoryitems',
            localField: 'inventoryItem',
            foreignField: '_id',
            as: 'inv',
          },
        },
        { $unwind: { path: '$inv', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: '$type',
            cost: {
              $sum: {
                $multiply: [
                  { $abs: { $ifNull: ['$quantity', 0] } },
                  { $ifNull: ['$inv.costPerUnit', { $ifNull: ['$inv.unitCost', 0] }] },
                ],
              },
            },
          },
        },
      ]),
      Branch.find({ active: true }).select('_id name code').lean(),
    ]);

    const facet = orderFacets[0] || {};
    const kpiRow = facet.kpis?.[0] || {};
    const totalOrders = kpiRow.totalOrders || 0;
    const grossRevenue = Number((kpiRow.grossRevenue || 0).toFixed(2));
    const totalDiscounts = Number((kpiRow.totalDiscounts || 0).toFixed(2));
    const totalTaxes = Number((kpiRow.totalTaxes || 0).toFixed(2));
    const netRevenue = Math.max(0, Number((grossRevenue - totalDiscounts).toFixed(2)));

    const refundRow = refundedAgg[0] || {};
    const totalRefunds = Number((refundRow.totalRefunds || 0).toFixed(2));
    const refundsCount = refundRow.refundsCount || 0;

    const paymentBreakdown = {};
    for (const row of facet.paymentBreakdown || []) {
      paymentBreakdown[row._id] = {
        count: row.count,
        amount: Math.round(row.amount * 100) / 100,
      };
    }

    const sortedProducts = (facet.products || []).map((p) => ({
      name: p._id,
      quantity: p.quantity,
      revenue: Math.round(p.revenue * 100) / 100,
    }));
    const topProducts = sortedProducts.slice(0, 10);
    const slowProducts = sortedProducts.slice(-10).reverse();

    let cogs = 0;
    let wastageCost = 0;
    for (const row of invAgg) {
      if (row._id === 'order_consumption') cogs += row.cost || 0;
      else wastageCost += row.cost || 0;
    }
    cogs = Math.round(cogs * 100) / 100;
    wastageCost = Math.round(wastageCost * 100) / 100;

    const totalExpenses = Number((expenseAgg[0]?.totalExpenses || 0).toFixed(2));
    const grossMargin = Math.round((netRevenue - cogs) * 100) / 100;
    const estimatedNetProfit = Math.round((grossMargin - totalExpenses - wastageCost) * 100) / 100;

    const branchMap = {};
    allBranches.forEach((b) => {
      branchMap[String(b._id)] = { id: b._id, name: b.name, code: b.code, orders: 0, revenue: 0 };
    });
    for (const row of facet.branchOrders || []) {
      const bid = String(row._id || 'unassigned');
      if (branchMap[bid]) {
        branchMap[bid].orders = row.orders;
        branchMap[bid].revenue = Number((row.revenue || 0).toFixed(2));
      }
    }

    return res.json({
      range,
      kpis: {
        totalOrders,
        grossRevenue,
        totalDiscounts,
        netRevenue,
        totalTaxes,
        totalRefunds,
        refundsCount,
        cogs,
        wastageCost,
        totalExpenses,
        grossMargin,
        estimatedNetProfit,
      },
      paymentBreakdown,
      topProducts,
      slowProducts,
      branchPerformance: Object.values(branchMap),
    });
  } catch (error) {
    console.error('Business report error:', error);
    return res.status(500).json({ error: 'Failed to generate business report.' });
  }
});

// GET /api/analytics/summary — Coalesced Historical (<todayStart, 300s TTL) + Today ($facet) split + precompressed L1 cache
router.get('/summary', protect, ownerOrManager, async (req, res) => {
  try {
    const branchIdStr = (req.query.branchId && mongoose.isValidObjectId(req.query.branchId))
      ? String(req.query.branchId)
      : 'all';
    const now = new Date();
    const todayKeyDate = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    const summarySubKey = `summary:${branchIdStr}:${todayKeyDate}`;

    const computeSummaryPayload = async () => {
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);

      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last12MonthsStart = new Date(now.getFullYear(), now.getMonth() - 11, 1);

      const branchFilter = {};
      if (branchIdStr !== 'all') {
        branchFilter.branchId = new mongoose.Types.ObjectId(branchIdStr);
      }

      const histSubKey = `hist:${branchIdStr}:${todayKeyDate}`;
      let hist = req.tenantId
        ? await getVersionedCache('analyticsHist', req.tenantId, histSubKey, 300)
        : null;

      if (!hist) {
        hist = await coalesceInFlight(`analyticsHist:${String(req.tenantId || 'global')}:${histSubKey}`, async () => {
          const histMatch = {
            ...branchFilter,
            createdAt: { $lt: todayStart },
            $nor: [{ paymentMethod: 'razorpay', paymentStatus: { $nin: ['paid', 'refunded'] } }],
          };
          const [
            histOrdersFacet,
            histTopProductsRaw,
          ] = await Promise.all([
            Order.aggregate([
              { $match: histMatch },
              {
                $facet: {
                  kpi: [
                    {
                      $group: {
                        _id: null,
                        totalHistOrders: { $sum: 1 },
                        thisMonthOrders: { $sum: { $cond: [{ $gte: ['$createdAt', thisMonthStart] }, 1, 0] } },
                        thisMonthPaidOrders: {
                          $sum: {
                            $cond: [{ $and: [{ $gte: ['$createdAt', thisMonthStart] }, { $eq: ['$paymentStatus', 'paid'] }] }, 1, 0],
                          },
                        },
                        thisMonthRevenue: {
                          $sum: {
                            $cond: [{ $and: [{ $gte: ['$createdAt', thisMonthStart] }, { $eq: ['$paymentStatus', 'paid'] }] }, '$total', 0],
                          },
                        },
                        lastMonthRevenue: {
                          $sum: {
                            $cond: [
                              {
                                $and: [
                                  { $gte: ['$createdAt', lastMonthStart] },
                                  { $lt: ['$createdAt', thisMonthStart] },
                                  { $eq: ['$paymentStatus', 'paid'] },
                                ],
                              },
                              '$total',
                              0,
                            ],
                          },
                        },
                      },
                    },
                  ],
                  monthly: [
                    { $match: { createdAt: { $gte: last12MonthsStart } } },
                    {
                      $group: {
                        _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
                        orders: { $sum: 1 },
                        revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
                      },
                    },
                  ],
                  status: [
                    { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
                  ],
                  payment: [
                    {
                      $group: {
                        _id: '$paymentMethod',
                        count: { $sum: 1 },
                        revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
                      },
                    },
                  ],
                  hourly: [
                    { $match: { createdAt: { $gte: thisMonthStart } } },
                    { $group: { _id: { $hour: '$createdAt' }, count: { $sum: 1 } } },
                  ],
                  daily: [
                    { $match: { createdAt: { $gte: thisMonthStart } } },
                    {
                      $group: {
                        _id: { $dayOfMonth: '$createdAt' },
                        orders: { $sum: 1 },
                        revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
                      },
                    },
                  ],
                },
              },
            ]),
            Order.aggregate([
              { $match: { ...histMatch, orderStatus: { $ne: 'cancelled' } } },
              { $unwind: '$items' },
              {
                $group: {
                  _id: '$items.name',
                  quantity: { $sum: '$items.quantity' },
                  revenue: { $sum: '$items.itemTotal' },
                },
              },
            ]),
          ]);

          const hf = histOrdersFacet[0] || {};
          const computedHist = {
            kpi: hf.kpi?.[0] || {
              totalHistOrders: 0,
              thisMonthOrders: 0,
              thisMonthPaidOrders: 0,
              thisMonthRevenue: 0,
              lastMonthRevenue: 0,
            },
            monthly: hf.monthly || [],
            status: hf.status || [],
            payment: hf.payment || [],
            hourly: hf.hourly || [],
            daily: hf.daily || [],
            topProducts: histTopProductsRaw || [],
          };
          if (req.tenantId) {
            await setVersionedCache('analyticsHist', req.tenantId, histSubKey, computedHist, 300);
          }
          return computedHist;
        });
      }

      // Query ONLY today's orders (>= todayStart) in a single $facet pipeline + live catalog counts
      const [todayFacetRows, totalProducts, totalCategories] = await Promise.all([
        Order.aggregate([
          {
            $match: {
              ...branchFilter,
              createdAt: { $gte: todayStart },
              $nor: [{ paymentMethod: 'razorpay', paymentStatus: { $nin: ['paid', 'refunded'] } }],
            },
          },
          {
            $facet: {
              kpi: [
                {
                  $group: {
                    _id: null,
                    todayOrders: { $sum: 1 },
                    todayPaidOrders: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] } },
                    todayRevenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
                  },
                },
              ],
              status: [
                { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
              ],
              payment: [
                {
                  $group: {
                    _id: '$paymentMethod',
                    count: { $sum: 1 },
                    revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$total', 0] } },
                  },
                },
              ],
              hourly: [
                { $group: { _id: { $hour: '$createdAt' }, count: { $sum: 1 } } },
              ],
              topProducts: [
                { $match: { orderStatus: { $ne: 'cancelled' } } },
                { $unwind: '$items' },
                {
                  $group: {
                    _id: '$items.name',
                    quantity: { $sum: '$items.quantity' },
                    revenue: { $sum: '$items.itemTotal' },
                  },
                },
              ],
            },
          },
        ]),
        Product.countDocuments(),
        Category.countDocuments(),
      ]);

      const tf = todayFacetRows[0] || {};
      const todayKpi = tf.kpi?.[0] || { todayOrders: 0, todayPaidOrders: 0, todayRevenue: 0 };
      const histKpi = hist.kpi || {};

      const thisMonthOrders = (histKpi.thisMonthOrders || 0) + (todayKpi.todayOrders || 0);
      const thisMonthPaidOrders = (histKpi.thisMonthPaidOrders || 0) + (todayKpi.todayPaidOrders || 0);
      const thisMonthRevenue = Number(((histKpi.thisMonthRevenue || 0) + (todayKpi.todayRevenue || 0)).toFixed(2));
      const lastMonthRevenue = Number((histKpi.lastMonthRevenue || 0).toFixed(2));
      const revenueGrowth = lastMonthRevenue === 0 ? null
        : (((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100).toFixed(1);

      const kpi = {
        todayOrders: todayKpi.todayOrders || 0,
        todayRevenue: Number((todayKpi.todayRevenue || 0).toFixed(2)),
        thisMonthOrders,
        thisMonthRevenue,
        lastMonthRevenue,
        revenueGrowth,
        totalOrders: (histKpi.totalHistOrders || 0) + (todayKpi.todayOrders || 0),
        totalProducts: totalProducts || 0,
        totalCategories: totalCategories || 0,
        avgOrderValue: thisMonthPaidOrders > 0 ? Math.round(thisMonthRevenue / thisMonthPaidOrders) : 0,
      };

      const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthlyMap = {};
      for (const { _id, orders, revenue } of (hist.monthly || [])) {
        monthlyMap[`${_id.year}-${_id.month}`] = { orders, revenue };
      }
      const curMonthKey = `${now.getFullYear()}-${now.getMonth() + 1}`;
      if (!monthlyMap[curMonthKey]) monthlyMap[curMonthKey] = { orders: 0, revenue: 0 };
      monthlyMap[curMonthKey].orders += (todayKpi.todayOrders || 0);
      monthlyMap[curMonthKey].revenue += (todayKpi.todayRevenue || 0);

      const monthly = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
        const m = monthlyMap[key] || { orders: 0, revenue: 0 };
        monthly.push({
          month: MONTHS[d.getMonth()],
          year: d.getFullYear(),
          label: `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
          orders: m.orders,
          revenue: Math.round(m.revenue),
        });
      }

      const statusMap = new Map();
      for (const { _id, count } of [...(hist.status || []), ...(tf.status || [])]) {
        statusMap.set(_id, (statusMap.get(_id) || 0) + count);
      }
      const statusBreakdown = [...statusMap.entries()].map(([status, count]) => ({ status, count }));

      const paymentMap = new Map();
      for (const { _id, count, revenue } of [...(hist.payment || []), ...(tf.payment || [])]) {
        const prev = paymentMap.get(_id) || { count: 0, revenue: 0 };
        prev.count += count;
        prev.revenue += revenue;
        paymentMap.set(_id, prev);
      }
      const paymentSplit = [...paymentMap.entries()].map(([method, v]) => ({
        method,
        count: v.count,
        revenue: Math.round(v.revenue),
      }));

      const productMap = new Map();
      for (const { _id, quantity, revenue } of [...(hist.topProducts || []), ...(tf.topProducts || [])]) {
        const prev = productMap.get(_id) || { quantity: 0, revenue: 0 };
        prev.quantity += quantity;
        prev.revenue += revenue;
        productMap.set(_id, prev);
      }
      const topProducts = [...productMap.entries()]
        .sort((a, b) => b[1].quantity - a[1].quantity)
        .slice(0, 10)
        .map(([name, v]) => ({
          name,
          quantity: v.quantity,
          revenue: Math.round(v.revenue),
        }));

      const hourlyMap = {};
      for (const { _id, count } of [...(hist.hourly || []), ...(tf.hourly || [])]) {
        hourlyMap[_id] = (hourlyMap[_id] || 0) + count;
      }
      const hourlyTraffic = Array.from({ length: 24 }, (_, h) => ({
        hour: h,
        label: h === 0 ? '12am' : h < 12 ? `${h}am` : h === 12 ? '12pm' : `${h - 12}pm`,
        orders: hourlyMap[h] || 0,
      }));

      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const dailyMap = {};
      for (const { _id, orders, revenue } of (hist.daily || [])) {
        dailyMap[_id] = { orders, revenue };
      }
      const todayDom = now.getDate();
      if (!dailyMap[todayDom]) dailyMap[todayDom] = { orders: 0, revenue: 0 };
      dailyMap[todayDom].orders += (todayKpi.todayOrders || 0);
      dailyMap[todayDom].revenue += (todayKpi.todayRevenue || 0);
      const dailyOrders = Array.from({ length: daysInMonth }, (_, i) => {
        const d = dailyMap[i + 1] || { orders: 0, revenue: 0 };
        return {
          day: i + 1,
          label: `${i + 1}`,
          orders: d.orders,
          revenue: Math.round(d.revenue),
        };
      });

      return {
        kpi,
        monthly,
        statusBreakdown,
        paymentSplit,
        topProducts,
        hourlyTraffic,
        dailyOrders,
      };
    };

    if (req.tenantId) {
      return await serveVersionedJson(req, res, {
        namespace: 'analytics',
        scope: req.tenantId,
        subKey: summarySubKey,
        ttlSeconds: 20,
        loader: computeSummaryPayload,
      });
    }

    const payload = await computeSummaryPayload();
    res.json(payload);
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

// GET /api/analytics/reports/sales.xlsx
router.get('/reports/sales.xlsx', protect, ownerOrManager, async (req, res) => {
  try {
    const range = resolveReportRange(req.query);
    if (!range) return res.status(400).json({ error: 'Provide a valid date range of at most 366 days.' });
    const orders = await loadPaidOrders(range, req.query.branchId);

    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Sales Report');

    const headers = ['Order', 'Date', 'Customer', 'Phone', 'Table', 'Items', 'Payment', 'Subtotal', 'Discount', 'Coupon', 'Tax', 'Total'];
    const headerRow = sheet.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF7D5436' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
    });

    for (const order of orders) {
      const row = sheet.addRow([
        order.orderNumber,
        order.createdAt.toISOString().split('T')[0],
        order.customer?.name || '',
        order.customer?.phone || '',
        order.tableNumber,
        order.items?.map((item) => `${item.name} x${item.quantity}`).join('; '),
        order.paymentMethod,
        order.subtotal,
        order.discount || 0,
        order.couponCode || '',
        order.tax,
        order.total,
      ]);
      row.eachCell((cell) => {
        cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
        cell.alignment = { vertical: 'middle', wrapText: true };
      });
    }

    sheet.columns.forEach((column) => {
      column.width = Math.max(15, Math.min(40, (column.width || 15)));
    });

    const tenantSlug = String(req.tenant?.slug || 'cafe').replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${tenantSlug}-sales-${range.from.toISOString().slice(0, 10)}.xlsx"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Excel export error:', error);
    return res.status(500).json({ error: 'Failed to generate Excel report.' });
  }
});

export default router;
