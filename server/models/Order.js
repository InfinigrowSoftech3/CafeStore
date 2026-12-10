import crypto from 'crypto';
import mongoose from 'mongoose';
import { runWithTenant, tenantIsolationPlugin } from '../utils/tenantContext.js';
import Counter from './Counter.js';
import { allocateNextSequence, clearCounterLeases } from '../utils/counterAllocator.js';

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  image: { type: String, default: '' },
  kitchenStation: {
    type: String,
    enum: ['BAR', 'KITCHEN', 'BAKERY', 'DESSERT'],
    default: 'KITCHEN',
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'],
    default: 'pending',
  },
  statusUpdatedAt: { type: Date, default: null },
  statusUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  addons: [{
    name: String,
    price: Number,
  }],
  variant: {
    name: String,
    price: Number,
  },
  specialInstructions: { type: String, default: '' },
  itemTotal: { type: Number, required: true },
});

const orderSchema = new mongoose.Schema({
  // Payment verification must be idempotent: track verification state
  paymentVerifiedAt: { type: Date, default: null },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null, index: true },
  orderType: {
    type: String,
    enum: ['dine_in', 'takeaway', 'delivery', 'counter'],
    default: 'dine_in',
    index: true,
  },
  orderNumber: { type: String, required: true },
  tableNumber: { type: Number, default: 0 },
  diningSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', required: false, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: false, index: true },
  customer: {
    name: { type: String, default: 'Walk-in Customer' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    marketingConsent: { type: Boolean, default: false },
  },
  items: [orderItemSchema],
  subtotal: { type: Number, required: true },
  discount: { type: Number, default: 0, min: 0 },
  couponCode: { type: String, default: '', trim: true, maxlength: 32 },
  tax: { type: Number, required: true },
  total: { type: Number, required: true },
  taxRate: { type: Number, default: 5 }, // 5% GST
  gstDetails: {
    invoiceNumber: { type: String, default: '' },
    invoiceDate: { type: Date, default: null },
    customerGstin: { type: String, default: '', trim: true },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    taxableAmount: { type: Number, default: 0 },
    hsnSummary: [{ type: mongoose.Schema.Types.Mixed }],
    taxBreakdown: { type: mongoose.Schema.Types.Mixed },
  },
  currency: { type: String, uppercase: true, default: 'INR' },
  paymentMethod: {
    type: String,
    enum: ['razorpay', 'cash', 'upi', 'card', 'split', 'pending'],
    default: 'cash',
  },
  splitPayments: [{
    method: { type: String, enum: ['cash', 'upi', 'card', 'razorpay'] },
    amount: { type: Number, required: true },
    reference: { type: String, default: '' },
  }],
  paymentStatus: {
    type: String,
    enum: ['pending', 'payment_created', 'payment_processing', 'paid', 'refund_pending', 'failed', 'cancelled', 'refunded'],
    default: 'pending',
  },
  cashVerificationStatus: {
    type: String,
    enum: ['not_required', 'pending', 'confirmed', 'rejected'],
    default: 'not_required',
  },
  orderStatus: {
    type: String,
    enum: ['pending', 'confirmed', 'preparing', 'ready', 'served', 'completed', 'cancelled', 'held'],
    default: 'pending',
  },
  posMetadata: {
    cashierId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    station: { type: String, default: '' },
    offlineSynced: { type: Boolean, default: false },
    offlineSyncId: { type: String, default: '' },
    heldAt: { type: Date, default: null },
    isHeld: { type: Boolean, default: false },
    settledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    settledAt: { type: Date, default: null },
    cashierAttestation: { type: mongoose.Schema.Types.Mixed, default: null },
    externalTerminalAttestation: { type: mongoose.Schema.Types.Mixed, default: null },
    splitSettlement: { type: mongoose.Schema.Types.Mixed, default: null },
    reconciliationRequired: { type: Boolean, default: false },
    reconciliationReason: { type: String, default: '' },
  },
  statusHistory: [{
    status: { type: String, required: true },
    previousStatus: { type: String, default: null },
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, default: '' },
  }],
  discountDetails: {
    appliedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reason: { type: String, default: '' },
    approvalType: { type: String, default: '' },
    manualDiscount: { type: Number, default: 0 },
    couponDiscount: { type: Number, default: 0 },
  },
  inventoryProcessed: { type: Boolean, default: false },
  fulfilmentStatus: {
    type: String,
    enum: ['pending', 'fulfilled', 'failed', 'refund_required', 'cancelled'],
    default: 'pending',
  },
  fulfilmentUpdatedAt: { type: Date, default: null },
  fulfilmentError: {
    code: { type: String, default: '' },
    message: { type: String, default: '' },
    failedAt: { type: Date, default: null },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  inventoryProcessingStatus: {
    type: String,
    enum: ['not_required', 'pending', 'processed', 'failed', 'restored'],
    default: 'pending',
  },
  inventoryProcessedAt: { type: Date, default: null },
  inventoryRestored: { type: Boolean, default: false },
  inventoryRestoredAt: { type: Date, default: null },
  inventoryError: {
    message: { type: String, default: '' },
    code: { type: String, default: '' },
    failedAt: { type: Date, default: null },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  paymentReconciliationStatus: {
    type: String,
    enum: ['not_required', 'pending', 'reconciled', 'mismatch', 'reconciliation_required'],
    default: 'not_required',
  },
  reconciliationNotes: { type: String, default: '' },
  idempotencyKey: { type: String, sparse: true },
  razorpayOrderId: { type: String, default: '' },
  razorpayPaymentId: { type: String, default: '' },
  razorpaySignature: { type: String, default: '' },
  paymentFailureReason: { type: String, default: '' },
  customerStatsRecorded: { type: Boolean, default: false },
  couponClaimed: { type: Boolean, default: false },
  notes: { type: String, default: '' },
  loyaltyPointsAwarded: { type: Boolean, default: false },
  loyaltyPointsEarned: { type: Number, default: 0, min: 0 },
  loyaltyPointsReversed: { type: Boolean, default: false },
  rating: {
    score: { type: Number, min: 1, max: 5 },
    comment: { type: String, default: '', maxlength: 500 },
    submittedAt: { type: Date },
  },
  accessTokenHash: { type: String, required: true },
}, { timestamps: true });

export const getNextOrderNumber = async (tenantId) => {
  const seq = await allocateNextSequence(tenantId, 'orderNumber', { defaultBase: 1000 });
  return `CAF${String(seq).padStart(4, '0')}`;
};

// Generate accessTokenHash and order number before required-field validation runs.
orderSchema.pre('validate', async function (next) {
  if (!this.accessTokenHash) {
    const raw = crypto.randomBytes(32).toString('hex');
    this.accessTokenHash = crypto.createHash('sha256').update(raw).digest('hex');
  }

  if (this.orderNumber) return next();

  try {
    this.orderNumber = await getNextOrderNumber(this.tenantId);
    return next();
  } catch (error) {
    next(error);
  }
});

orderSchema.index({ tenantId: 1, orderNumber: 1 }, { unique: true });
orderSchema.index({ tenantId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });
orderSchema.index({ tenantId: 1, accessTokenHash: 1 }, { unique: true });
orderSchema.index({ tenantId: 1, orderStatus: 1, createdAt: -1, _id: -1 });
orderSchema.index({ tenantId: 1, paymentStatus: 1, createdAt: -1 });
orderSchema.index({ tenantId: 1, branchId: 1, createdAt: -1 });
orderSchema.index({ tenantId: 1, branchId: 1, orderStatus: 1 });
orderSchema.index({ tenantId: 1, 'customer.phone': 1 });
orderSchema.index({ tenantId: 1, createdAt: -1, _id: -1 });
orderSchema.index({ tenantId: 1, tableNumber: 1, createdAt: -1 });
orderSchema.index({ tenantId: 1, diningSessionId: 1, createdAt: -1 });
orderSchema.index({ tenantId: 1, customerId: 1, createdAt: -1 });
orderSchema.index({ tenantId: 1, 'posMetadata.offlineSyncId': 1 }, { sparse: true });
orderSchema.index({ tenantId: 1, inventoryProcessingStatus: 1 });
orderSchema.index({ tenantId: 1, fulfilmentStatus: 1, createdAt: -1 });
orderSchema.index({ razorpayOrderId: 1 }, { sparse: true });

export const initializeOrderNumberCounter = async (tenantId) => {
  if (!tenantId) return;
  clearCounterLeases(tenantId, 'orderNumber');
  await Counter.findOneAndUpdate(
    { _id: 'orderNumber', tenantId },
    { $max: { seq: 1000 } },
    { upsert: true, setDefaultsOnInsert: true }
  );
};

orderSchema.plugin(tenantIsolationPlugin);
export default mongoose.model('Order', orderSchema);
