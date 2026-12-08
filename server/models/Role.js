import mongoose from 'mongoose';
import { tenantIsolationPlugin } from '../utils/tenantContext.js';

const roleSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true, lowercase: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, default: '', trim: true, maxlength: 300 },
  permissions: [{ type: String, trim: true }],
  terminals: [{ type: String, trim: true, lowercase: true }],
  isSystem: { type: Boolean, default: false },
  isEditable: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

roleSchema.index({ tenantId: 1, key: 1 }, { unique: true });
roleSchema.plugin(tenantIsolationPlugin);

export default mongoose.model('Role', roleSchema);
