import mongoose from 'mongoose';
import { bumpCacheVersion } from '../utils/cache.js';
import { VALID_THEMES } from '../config/themes.js';

const tenantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, lowercase: true, trim: true, unique: true, match: /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/ },
  status: { type: String, enum: ['active', 'suspended'], default: 'active', required: true },
  plan: { type: String, default: 'starter', required: true },
  subscription: {
    plan: { type: String, default: 'starter' },
    status: { type: String, enum: ['trial', 'active', 'past_due', 'cancelled', 'suspended'], default: 'trial' },
    trialEndsAt: { type: Date, default: () => new Date(Date.now() + 14 * 86400000) },
    currentPeriodEnd: { type: Date, default: null },
    gracePeriodUntil: { type: Date, default: null },
    razorpaySubscriptionId: { type: String, default: '' },
    razorpayCustomerId: { type: String, default: '' },
    subscriptionCreatedAt: { type: Date, default: null },
  },
  settings: {
    cafeName: { type: String, trim: true, maxlength: 100, default: '' },
    logoUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    heroImageUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    tagline: { type: String, trim: true, maxlength: 200, default: '' },
    primaryColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#075B43' },
    secondaryColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#12A878' },
    backgroundColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#F5F8F5' },
    accentColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#D6AE63' },
    currency: { type: String, uppercase: true, match: /^[A-Z]{3}$/, default: 'INR' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    gstNumber: { type: String, trim: true, maxlength: 32, default: '' },
    taxRate: { type: Number, min: 0, max: 100, default: 5 },
    address: { type: String, trim: true, maxlength: 500, default: '' },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
    contactPhone: { type: String, trim: true, maxlength: 32, default: '' },
    openingHours: { type: mongoose.Schema.Types.Mixed, default: {} },
    gstSettings: {
      gstin: { type: String, trim: true, default: '' },
      legalName: { type: String, trim: true, default: '' },
      tradeName: { type: String, trim: true, default: '' },
      stateCode: { type: String, trim: true, default: '24' },
      compositionScheme: { type: Boolean, default: false },
      invoicePrefix: { type: String, trim: true, default: 'INV' },
      nextInvoiceNumber: { type: Number, default: 1001 },
    },
    posSettings: {
      autoAcceptOrders: { type: Boolean, default: false },
      printReceiptOnOrder: { type: Boolean, default: true },
      defaultStation: { type: String, default: 'KITCHEN' },
      maxCashierDiscountPercent: { type: Number, default: 20, min: 0, max: 100 },
      maxCashierDiscountAmount: { type: Number, default: 500, min: 0 },
      allowStackingDiscountAndCoupon: { type: Boolean, default: false },
      requireManagerDiscountApproval: { type: Boolean, default: true },
      requireOfflineCashReconciliation: { type: Boolean, default: true },
    },
    tableSettings: {
      cleaningStepEnabled: { type: Boolean, default: true },
      autoReleaseMinutes: { type: Number, min: 0, max: 120, default: 5 },
    },
    wizardProgress: {
      completedSteps: { type: [String], default: [] },
      currentStep: { type: String, default: 'branding' },
    },
  },
  branding: {
    logo: { type: String, trim: true, maxlength: 2048, default: '' },
    logoConfig: {
      type: {
        type: String,
        enum: ['custom', 'builtin'],
        default: 'builtin',
      },
      imageUrl: { type: String, trim: true, maxlength: 2048, default: '' },
      format: { type: String, trim: true, lowercase: true, maxlength: 16, default: '' },
      templateId: {
        type: String,
        enum: [
          'classic-coffee-cup',
          'modern-coffee-bean',
          'luxury-cafe-emblem',
          'modern-monogram',
          'botanical-cafe',
        ],
        default: 'classic-coffee-cup',
      },
      customization: {
        cafeName: { type: String, trim: true, maxlength: 100, default: '' },
        tagline: { type: String, trim: true, maxlength: 80, default: '' },
        initials: { type: String, trim: true, uppercase: true, maxlength: 4, default: '' },
        backgroundColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#FFFFFF' },
        symbolColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#C89B3C' },
        textColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#0F3D2E' },
        typography: {
          type: String,
          enum: ['display', 'serif', 'modern', 'mono'],
          default: 'serif',
        },
        customColors: { type: Boolean, default: false },
        transparentBg: { type: Boolean, default: true },
        letterSpacing: { type: Number, min: -2, max: 16, default: 2 },
        showBorder: { type: Boolean, default: false },
      },
    },
    logoSettings: {
      shape: {
        type: String,
        enum: ['original', 'square', 'circular', 'horizontal'],
        default: 'square',
      },
      variant: {
        type: String,
        enum: ['light', 'dark'],
        default: 'light',
      },
      backgroundColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#FFFFFF' },
      symbolColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#075B43' },
      textColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#17251F' },
      zoom: { type: Number, min: 0.5, max: 3, default: 1 },
      offsetX: { type: Number, min: -100, max: 100, default: 0 },
      offsetY: { type: Number, min: -100, max: 100, default: 0 },
    },
    previousLogo: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    cafeDisplayName: { type: String, trim: true, maxlength: 100, default: '' },
    tagline: { type: String, trim: true, maxlength: 200, default: '' },
    primaryColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#075B43' },
    useCustomPrimary: { type: Boolean, default: false },
    theme: {
      type: String,
      enum: VALID_THEMES,
      default: 'emerald',
    },
    appearance: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light',
    },
  },
  paymentCredentialsEncrypted: { type: String, select: false, default: '' },
  razorpayWebhookSecret: { type: String, select: false, default: '' },
  deletionRequestedAt: { type: Date, default: null },
  scheduledPurgeAt: { type: Date, default: null },
}, { timestamps: { createdAt: true, updatedAt: true } });

tenantSchema.pre('validate', function syncDefaultBranding(next) {
  if (!this.settings) this.settings = {};
  if (!this.branding) this.branding = {};
  if (!this.branding.logoConfig) this.branding.logoConfig = {};
  if (!this.branding.logoSettings) this.branding.logoSettings = {};

  const resolvedName = this.branding.cafeDisplayName || this.settings.cafeName || this.name;
  if (resolvedName) {
    if (!this.branding.cafeDisplayName) this.branding.cafeDisplayName = resolvedName;
    if (!this.settings.cafeName) this.settings.cafeName = resolvedName;
  }

  const resolvedLogo = this.branding.logoConfig.imageUrl || this.branding.logo || this.settings.logoUrl || '';
  if (this.branding.logoConfig.type === 'builtin') {
    this.branding.logo = '';
    this.settings.logoUrl = '';
    this.branding.logoConfig.imageUrl = '';
  } else if (resolvedLogo && resolvedLogo !== '/logo.png') {
    this.branding.logo = resolvedLogo;
    this.settings.logoUrl = resolvedLogo;
    this.branding.logoConfig.type = 'custom';
    this.branding.logoConfig.imageUrl = resolvedLogo;
  } else {
    this.branding.logoConfig.type = 'builtin';
    this.branding.logoConfig.imageUrl = '';
  }

  if (!this.branding.logoConfig.templateId) {
    this.branding.logoConfig.templateId = 'classic-coffee-cup';
  }
  if (!this.branding.theme) this.branding.theme = 'emerald';
  if (!this.branding.appearance) this.branding.appearance = 'light';
  if (!this.branding.primaryColor) this.branding.primaryColor = '#075B43';
  if (this.branding.useCustomPrimary === undefined) {
    this.branding.useCustomPrimary = this.branding.theme === 'custom';
  }
  next();
});

const invalidateTenantCaches = function (doc) {
  bumpCacheVersion('cafe', 'global').catch(() => {});
  const id = doc?._id || (typeof this?.getFilter === 'function' ? this.getFilter()?._id : null);
  if (id) bumpCacheVersion('paymentConfig', String(id)).catch(() => {});
};
for (const hookOp of ['save', 'findOneAndUpdate', 'findOneAndDelete', 'updateOne', 'updateMany', 'deleteOne', 'deleteMany', 'insertMany', 'replaceOne', 'findOneAndReplace']) {
  tenantSchema.post(hookOp, invalidateTenantCaches);
}

export default mongoose.model('Tenant', tenantSchema);
