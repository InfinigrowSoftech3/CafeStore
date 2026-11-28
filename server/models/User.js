import mongoose from 'mongoose';
import { bumpCacheVersion } from '../utils/cache.js';
import bcrypt from 'bcryptjs';
import { tenantIsolationPlugin } from '../utils/tenantContext.js';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6 },
  // `admin` and `staff` remain valid for existing accounts. Authorization maps
  role: {
    type: String,
    enum: ['owner', 'manager', 'cashier', 'kitchen', 'waiter', 'inventory_manager', 'super_admin', 'admin', 'staff', 'customer'],
    default: 'owner',
  },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null, index: true },
  permissions: [{ type: String, trim: true }],
  active: { type: Boolean, default: true },
  failedLoginAttempts: { type: Number, default: 0, select: false },
  loginLockUntil: { type: Date, default: null, select: false },
  refreshTokenHash: { type: String, default: '', select: false },
  refreshTokenExpiresAt: { type: Date, default: null, select: false },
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
  delete obj.twoFactorSecretEncrypted;
  delete obj.twoFactorPendingSecretEncrypted;
  delete obj.twoFactorLastCodeStep;
  delete obj.recoveryCodes;
  return obj;
};

userSchema.plugin(tenantIsolationPlugin);
userSchema.index({ email: 1 });
userSchema.index({ tenantId: 1, email: 1 }, { unique: true });
const invalidateUserAuthCache = () => {
  bumpCacheVersion('authUser', 'global').catch(() => {});
};
for (const hookOp of ['save', 'findOneAndUpdate', 'findOneAndDelete', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'insertMany', 'replaceOne', 'findOneAndReplace']) {
  userSchema.post(hookOp, invalidateUserAuthCache);
}

export default mongoose.model('User', userSchema);
