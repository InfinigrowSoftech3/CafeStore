import mongoose from 'mongoose';
import { tenantIsolationPlugin } from '../utils/tenantContext.js';

const tableSchema = new mongoose.Schema({
  tableNumber: { type: Number, required: true },
  label: { type: String, default: '' },
  qrCode: { type: String, default: '' }, // base64 QR image
  qrUrl: { type: String, default: '' },
  active: { type: Boolean, default: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null, index: true },
  status: {
    type: String,
    enum: ['AVAILABLE', 'OCCUPIED', 'RESERVED', 'WAITING_PAYMENT', 'CLEANING', 'DISABLED'],
    default: 'AVAILABLE',
  },
  seats: { type: Number, default: 4 },
  assignedWaiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  floor: { type: String, default: 'Ground Floor', trim: true },
  shape: { type: String, enum: ['square', 'round', 'rectangle'], default: 'square' },
  currentSessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'DiningSession', default: null },
  currentCustomer: {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
  },
  reservation: {
    customerName: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    partySize: { type: Number, default: 0 },
    reservedFor: { type: Date, default: null },
    notes: { type: String, default: '' },
    confirmedAt: { type: Date, default: null },
  },
  paidAt: { type: Date, default: null },
}, { timestamps: true });

tableSchema.plugin(tenantIsolationPlugin);
tableSchema.index({ tenantId: 1, tableNumber: 1 }, { unique: true });
tableSchema.index({ tenantId: 1, branchId: 1, tableNumber: 1 });
tableSchema.index({ tenantId: 1, status: 1 });
tableSchema.index({ tenantId: 1, active: 1 });
export default mongoose.model('Table', tableSchema);
