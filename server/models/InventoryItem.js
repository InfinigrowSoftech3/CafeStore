import mongoose from 'mongoose';
import { tenantIsolationPlugin, getTenantContext } from '../utils/tenantContext.js';
import { bumpCacheVersion, invalidateMenuCaches } from '../utils/cache.js';

export const INVENTORY_UNITS = [
  'piece', 'cup', 'glass', 'bottle',
  'gram', 'kilogram', 'millilitre', 'litre',
  'pack', 'box', 'unit',
];

const inventoryItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  sku: { type: String, default: '', trim: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryCategory', required: true },
  unit: { type: String, required: true, default: 'Piece', trim: true },
  currentQuantity: { type: Number, required: true, default: 0, min: 0 },
  minimumStock: { type: Number, default: 0, min: 0 },
  maximumStock: { type: Number, default: null },
  reorderLevel: { type: Number, default: 0, min: 0 },
  costPerUnit: { type: Number, default: 0, min: 0 },
  supplier: { type: String, default: '', trim: true },
  supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Branch', default: null, index: true },
  description: { type: String, default: '' },
  active: { type: Boolean, default: true },
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

inventoryItemSchema.virtual('status').get(function () {
  if (this.currentQuantity <= 0) return 'out_of_stock';
  if (this.minimumStock > 0 && this.currentQuantity <= this.minimumStock) return 'low_stock';
  return 'in_stock';
});

inventoryItemSchema.virtual('stockValue').get(function () {
  return Number((this.currentQuantity * this.costPerUnit).toFixed(2));
});

inventoryItemSchema.index({ tenantId: 1, active: 1, currentQuantity: 1 });
inventoryItemSchema.index({ name: 'text' });
inventoryItemSchema.index({ tenantId: 1, branchId: 1, active: 1 });
inventoryItemSchema.index({ tenantId: 1, category: 1 });
inventoryItemSchema.index({ tenantId: 1, currentQuantity: 1 });

const invalidateInventoryMetaCaches = function (doc) {
  const op = this?.op;
  if (op === 'updateOne' || op === 'updateMany' || op === 'findOneAndUpdate') {
    const upd = this.getUpdate?.() || {};
    const sets = upd.$set || upd;
    const touchesMeta = ('name' in sets) || ('unit' in sets) || ('active' in sets);
    if (!touchesMeta) return;
  }
  const tid = doc?.tenantId || this?.getFilter?.()?.tenantId || getTenantContext()?.tenantId;
  if (tid) {
    bumpCacheVersion('menuMappings', String(tid)).catch(() => {});
    invalidateMenuCaches(String(tid)).catch(() => {});
  }
};
for (const hookOp of ['save', 'findOneAndUpdate', 'findOneAndDelete', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'insertMany']) {
  inventoryItemSchema.post(hookOp, invalidateInventoryMetaCaches);
}

inventoryItemSchema.plugin(tenantIsolationPlugin);
export default mongoose.model('InventoryItem', inventoryItemSchema);
