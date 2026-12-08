import mongoose from 'mongoose';
import { tenantIsolationPlugin } from '../utils/tenantContext.js';

const auditEventSchema = new mongoose.Schema({
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null, index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  actorEmail: { type: String, default: '' },
  actorRole: { type: String, default: '' },
  action: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: String, default: '' },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  previousValue: { type: mongoose.Schema.Types.Mixed, default: null },
  newValue: { type: mongoose.Schema.Types.Mixed, default: null },
  ip: { type: String, default: '' },
  userAgent: { type: String, default: '' },
  impersonation: {
    isImpersonated: { type: Boolean, default: false },
    impersonatedBy: { type: String, default: '' },
    originalSuperAdminId: { type: String, default: '' },
  },
}, { timestamps: { createdAt: true, updatedAt: false } });

auditEventSchema.index({ tenantId: 1, createdAt: -1 });
auditEventSchema.index({ tenantId: 1, actorId: 1, createdAt: -1 });
auditEventSchema.index({ tenantId: 1, targetType: 1, targetId: 1, createdAt: -1 });

auditEventSchema.plugin(tenantIsolationPlugin);
export default mongoose.model('AuditEvent', auditEventSchema);
