import mongoose from 'mongoose';
import { tenantIsolationPlugin } from '../utils/tenantContext.js';

const fulfilmentAlertSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  orderNumber: { type: String, default: '' },
  paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', default: null },
  type: {
    type: String,
    enum: ['INSUFFICIENT_STOCK_PAID', 'INVENTORY_DEDUCTION_FAILED', 'REFUND_REQUIRED'],
    default: 'INSUFFICIENT_STOCK_PAID',
    required: true,
  },
  severity: { type: String, enum: ['warning', 'critical'], default: 'critical' },
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open', index: true },
  paymentStatus: { type: String, default: 'paid' },
  fulfilmentStatus: { type: String, default: 'failed' },
  paymentAmount: { type: Number, default: 0, min: 0 },
  currency: { type: String, default: 'INR' },
  reason: { type: String, required: true },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: { type: Date, default: null },
  resolvedAction: {
    type: String,
    enum: ['', 'retried_fulfilled', 'refunded', 'refund_requested', 'manual_override'],
    default: '',
  },
  resolutionNotes: { type: String, default: '' },
}, { timestamps: true });

fulfilmentAlertSchema.index({ tenantId: 1, status: 1, createdAt: -1 });
fulfilmentAlertSchema.index({ tenantId: 1, orderId: 1, status: 1 });

fulfilmentAlertSchema.plugin(tenantIsolationPlugin);
export default mongoose.model('FulfilmentAlert', fulfilmentAlertSchema);
