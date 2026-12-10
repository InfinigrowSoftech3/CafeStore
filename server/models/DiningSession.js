import mongoose from 'mongoose';
import { tenantIsolationPlugin } from '../utils/tenantContext.js';

const diningSessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, index: true },
  tableId: { type: mongoose.Schema.Types.ObjectId, ref: 'Table', default: null, index: true },
  tableNumber: { type: Number, required: true, index: true },
  customer: {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'IDLE', 'PAYMENT_PENDING', 'READY_TO_CLOSE', 'CLOSED', 'EXPIRED', 'CANCELLED'],
    default: 'ACTIVE',
    index: true,
  },
  startedAt: { type: Date, default: Date.now },
  lastActivityAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  closedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  closedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

diningSessionSchema.index({ status: 1, expiresAt: 1 });

diningSessionSchema.plugin(tenantIsolationPlugin);
diningSessionSchema.index({ tenantId: 1, tokenHash: 1 }, { unique: true });
export default mongoose.model('DiningSession', diningSessionSchema);
