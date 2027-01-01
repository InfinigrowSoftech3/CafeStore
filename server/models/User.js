import mongoose from 'mongoose';
import { bumpCacheVersion } from '../utils/cache.js';
import bcrypt from 'bcryptjs';
import { tenantIsolationPlugin } from '../utils/tenantContext.js';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6 },
  employeeId: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  avatarUrl: { type: String, trim: true, default: '' },
  // `admin` and `staff` remain valid for existing accounts. Authorization maps
  role: {
    type: String,
    enum: [
      'owner',
      'admin',
      'manager',
      'cashier',
      'kitchen',
      'waiter',
      'inventory_manager',
      'accountant',
      'receptionist',
      'super_admin',
      'staff',
      'customer',
    ],
    default: 'owner',
  },
  customRoleKey: { type: String, trim: true, lowercase: true, default: '' },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null, index: true },
  accessibleBranches: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Branch' }],
  terminals: [{ type: String, enum: ['pos', 'kds', 'staff', 'admin'] }],
  permissions: [{ type: String, trim: true }],
  customPermissions: { type: Boolean, default: false },
  status: {
    type: String,
    enum: ['active', 'invited', 'pending_verification', 'suspended', 'inactive'],
    default: 'active',
    index: true,
  },
  active: { type: Boolean, default: true },
  mustChangePassword: { type: Boolean, default: false },
  tokenVersion: { type: Number, default: 0 },
  joiningDate: { type: Date, default: Date.now },
  lastLoginAt: { type: Date, default: null },
  lastActiveAt: { type: Date, default: null },
  loginCount: { type: Number, default: 0 },
  invitationTokenHash: { type: String, default: '', select: false },
  invitationExpiresAt: { type: Date, default: null },
  invitedAt: { type: Date, default: null },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  deletedAt: { type: Date, default: null, index: true },
  failedLoginAttempts: { type: Number, default: 0, select: false },
  loginLockUntil: { type: Date, default: null, select: false },
  refreshTokenHash: { type: String, default: '', select: false },
  refreshTokenExpiresAt: { type: Date, default: null, select: false },
  refreshTokenHashes: [{
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    _id: false,
  }],
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorSecretEncrypted: { type: String, default: '', select: false },
  twoFactorPendingSecretEncrypted: { type: String, default: '', select: false },
  twoFactorVerifiedAt: { type: Date, default: null },
  twoFactorDisabledAt: { type: Date, default: null },
  twoFactorLastCodeStep: { type: Number, default: 0, select: false },
  recoveryCodes: [{
    codeHash: { type: String, required: true },
    used: { type: Boolean, default: false },
    usedAt: { type: Date, default: null },
  }],
  // Password reset
  resetPasswordToken: { type: String, default: '', select: false },
  resetPasswordExpiresAt: { type: Date, default: null, select: false },
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshTokenHash;
  delete obj.refreshTokenHashes;
  delete obj.twoFactorSecretEncrypted;
  delete obj.twoFactorPendingSecretEncrypted;
  delete obj.twoFactorLastCodeStep;
  delete obj.recoveryCodes;
  delete obj.invitationTokenHash;
  return obj;
};

userSchema.plugin(tenantIsolationPlugin);
userSchema.index({ email: 1 });
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });
userSchema.index({ tenantId: 1, employeeId: 1 });
userSchema.index({ tenantId: 1, status: 1, role: 1 });
const invalidateUserAuthCache = () => {
  bumpCacheVersion('authUser', 'global').catch(() => {});
};
for (const hookOp of ['save', 'findOneAndUpdate', 'findOneAndDelete', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'insertMany', 'replaceOne', 'findOneAndReplace']) {
  userSchema.post(hookOp, invalidateUserAuthCache);
}

export default mongoose.model('User', userSchema);
