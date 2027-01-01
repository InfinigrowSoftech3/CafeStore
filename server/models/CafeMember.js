import mongoose from 'mongoose';

const cafeMemberSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  cafeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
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
      'staff',
      'customer',
    ],
    default: 'owner',
  },
  status: {
    type: String,
    enum: ['active', 'invited', 'suspended', 'inactive'],
    default: 'active',
    index: true,
  },
  isDefault: { type: Boolean, default: false },
}, { timestamps: true });

cafeMemberSchema.index({ userId: 1, cafeId: 1 }, { unique: true });
cafeMemberSchema.index({ email: 1, cafeId: 1 }, { unique: true });
cafeMemberSchema.index({ cafeId: 1, status: 1 });

const CafeMember = mongoose.model('CafeMember', cafeMemberSchema);

export const syncCafeMemberForUser = async (user, { isDefault = false } = {}) => {
  if (!user?._id || !user?.tenantId || !user?.email) return null;
  const normalizedStatus = user.deletedAt
    ? 'inactive'
    : ['active', 'invited', 'suspended', 'inactive'].includes(user.status)
    ? user.status
    : user.active === false
    ? 'inactive'
    : 'active';

  return CafeMember.findOneAndUpdate(
    { userId: user._id, cafeId: user.tenantId },
    {
      $set: {
        email: String(user.email).trim().toLowerCase(),
        role: user.role || 'owner',
        status: normalizedStatus,
        ...(isDefault ? { isDefault: true } : {}),
      },
      $setOnInsert: {
        userId: user._id,
        cafeId: user.tenantId,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
};

export default CafeMember;
