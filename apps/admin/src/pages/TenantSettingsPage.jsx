import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Palette,
  Clock,
  CreditCard,
  Percent,
  ShieldCheck,
  Loader2,
  Eye,
  EyeOff,
  QrCode,
  Save,
  CheckCircle2,
  Layers,
  ExternalLink,
} from 'lucide-react';
import { getThemeTokens, normalizeHex, resolveThemeId } from '@cafe/shared';
import api from '../services/api';
import { env } from '../config/env';
import PageHeader from '../components/common/PageHeader';
import AppearanceBrandingPanel from '../components/settings/AppearanceBrandingPanel';

const DAYS_OF_WEEK = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
];

const CURRENCY_OPTIONS = [
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR - ₹)' },
  { code: 'USD', symbol: '$', label: 'US Dollar (USD - $)' },
  { code: 'EUR', symbol: '€', label: 'Euro (EUR - €)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (GBP - £)' },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham (AED - د.إ)' },
  { code: 'CAD', symbol: 'C$', label: 'Canadian Dollar (CAD - C$)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (AUD - A$)' },
  { code: 'SGD', symbol: 'S$', label: 'Singapore Dollar (SGD - S$)' },
];

const TIMEZONE_OPTIONS = [
  { tz: 'Asia/Kolkata', label: 'India Standard Time (Asia/Kolkata, UTC+5:30)' },
  { tz: 'Asia/Dubai', label: 'Gulf Standard Time (Asia/Dubai, UTC+4:00)' },
  { tz: 'Asia/Singapore', label: 'Singapore Standard Time (Asia/Singapore, UTC+8:00)' },
  { tz: 'Europe/London', label: 'London (Europe/London, GMT/BST)' },
  { tz: 'Europe/Paris', label: 'Central European Time (Europe/Paris, CET)' },
  { tz: 'America/New_York', label: 'Eastern Time (America/New_York, EST)' },
  { tz: 'America/Chicago', label: 'Central Time (America/Chicago, CST)' },
  { tz: 'America/Los_Angeles', label: 'Pacific Time (America/Los_Angeles, PST)' },
  { tz: 'UTC', label: 'Coordinated Universal Time (UTC)' },
];

const DEFAULT_THEME_PALETTE = getThemeTokens('emerald', 'light').palette;

const initial = {
  cafeName: '',
  logoUrl: '',
  theme: 'emerald',
  appearance: 'light',
  primaryColor: DEFAULT_THEME_PALETTE.primary,
  accentColor: DEFAULT_THEME_PALETTE.accent,
  useCustomPrimary: false,
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  gstNumber: '',
  taxRate: 5,
  address: '',
  contactEmail: '',
  contactPhone: '',
  openingHours: {},
  tableSettings: {
    cleaningStepEnabled: true,
    autoReleaseMinutes: 5,
  },
};

const MASKED_SECRET_RE = /^[\u2022*•\s]+$/;

const sanitizeSecretInput = (value) => {
  const trimmed = String(value || '').trim();
  return MASKED_SECRET_RE.test(trimmed) ? '' : trimmed;
};

export default function TenantSettingsPage({ defaultTab = 'brand' }) {
  const [activeTab, setActiveTab] = useState(defaultTab); // 'brand' | 'tax' | 'hours' | 'tables' | 'payments' | 'qr'

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const [settings, setSettings] = useState(initial);
  const [payment, setPayment] = useState({
    keyId: '',
    savedKeyId: '',
    keySecret: '',
    webhookSecret: '',
    configured: false,
    hasKeySecret: false,
    hasWebhookSecret: false,
  });
  const [editingCredentials, setEditingCredentials] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [brandDirty, setBrandDirty] = useState(false);
  const [brandSaving, setBrandSaving] = useState(false);
  const [showKeySecret, setShowKeySecret] = useState(false);
  const [showWebhookSecret, setShowWebhookSecret] = useState(false);

  // Structured hours parsed from openingHours
  const [schedule, setSchedule] = useState(() => {
    const defaultSchedule = {};
    DAYS_OF_WEEK.forEach(({ key }) => {
      defaultSchedule[key] = { open: true, from: '09:00', to: '22:00' };
    });
    return defaultSchedule;
  });

  useEffect(() => {
    let isMounted = true;
    api.get('/tenant/settings')
      .then(({ data }) => {
        if (!isMounted) return;
        const rawTenant = data.tenant || {};
        const branding = rawTenant.branding || {};
        const resolvedTheme = resolveThemeId(branding.theme || rawTenant.theme || 'emerald');
        const resolvedAppearance = (branding.appearance || rawTenant.appearance) === 'dark' ? 'dark' : 'light';
        const palette = getThemeTokens(resolvedTheme, resolvedAppearance).palette;
        const rawPrimary = normalizeHex(branding.primaryColor || rawTenant.primaryColor || '', palette.primary);

        const tenantData = {
          ...initial,
          ...rawTenant,
          theme: resolvedTheme,
          appearance: resolvedAppearance,
          primaryColor: rawPrimary,
          accentColor: rawTenant.accentColor || branding.accentColor || palette.accent,
          useCustomPrimary: Boolean(branding.useCustomPrimary ?? rawTenant.useCustomPrimary ?? resolvedTheme === 'custom'),
        };
        setSettings(tenantData);

        const rawHours = tenantData.openingHours || {};
        const parsedSchedule = {};
        DAYS_OF_WEEK.forEach(({ key }) => {
          const val = rawHours[key];
          if (val && typeof val === 'string' && val.toLowerCase() !== 'closed') {
            const parts = val.split('-').map((s) => s.trim());
            parsedSchedule[key] = { open: true, from: parts[0] || '09:00', to: parts[1] || '22:00' };
          } else {
            parsedSchedule[key] = { open: val ? false : true, from: '09:00', to: '22:00' };
          }
        });
        setSchedule(parsedSchedule);

        const isConfigured = Boolean(data.payment?.configured);
        setPayment({
          keyId: data.payment?.keyId || '',
          savedKeyId: data.payment?.keyId || '',
          keySecret: '',
          webhookSecret: '',
          configured: isConfigured,
          hasKeySecret: Boolean(data.payment?.hasKeySecret ?? isConfigured),
          hasWebhookSecret: Boolean(data.payment?.hasWebhookSecret ?? isConfigured),
        });
        setEditingCredentials(!isConfigured);
        setConfirmDisconnect(false);
      })
      .catch((error) => {
        const msg =
          (typeof error.response?.data?.error === 'string'
            ? error.response.data.error
            : error.response?.data?.error?.message) ||
          error.message ||
          'Could not load café settings.';
        toast.error(msg);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, []);

  const updateSetting = (key, value) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setIsDirty(true);
  };

  const handleScheduleChange = (dayKey, field, value) => {
    setSchedule((current) => ({
      ...current,
      [dayKey]: {
        ...current[dayKey],
        [field]: value,
      },
    }));
    setIsDirty(true);
  };

  const copyMondayToAll = () => {
    const monday = schedule.monday || { open: true, from: '09:00', to: '22:00' };
    const updated = {};
    DAYS_OF_WEEK.forEach(({ key }) => {
      updated[key] = { ...monday };
    });
    setSchedule(updated);
    setIsDirty(true);
    toast.success('Copied Monday schedule to all days.');
  };

  const saveGeneralSettings = async (event) => {
    if (event) event.preventDefault();

    const finalOpeningHours = {};
    DAYS_OF_WEEK.forEach(({ key }) => {
      const item = schedule[key];
      if (item && item.open) {
        finalOpeningHours[key] = `${item.from} - ${item.to}`;
      } else {
        finalOpeningHours[key] = 'Closed';
      }
    });

    const partialSettings =
      activeTab === 'tax'
        ? {
            currency: settings.currency,
            timezone: settings.timezone,
            gstNumber: settings.gstNumber || '',
            taxRate: Number(settings.taxRate ?? 5),
            address: settings.address || '',
            contactEmail: settings.contactEmail || '',
            contactPhone: settings.contactPhone || '',
          }
        : activeTab === 'hours'
          ? { openingHours: finalOpeningHours }
          : { tableSettings: settings.tableSettings };

    setSaving(true);
    try {
      const { data } = await api.patch('/tenant/settings', {
        settings: partialSettings,
      });
      setSettings((prev) => ({ ...prev, ...data.tenant }));
      setIsDirty(false);
      toast.success('Café settings saved successfully!');
    } catch (error) {
      const msg =
        (typeof error.response?.data?.error === 'string'
          ? error.response.data.error
          : error.response?.data?.error?.message) ||
        error.message ||
        'Could not save settings.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const savePaymentSettings = async (event) => {
    if (event) event.preventDefault();

    const cleanKeyId = String(payment.keyId || '').trim();
    const cleanKeySecret = sanitizeSecretInput(payment.keySecret);
    const cleanWebhookSecret = sanitizeSecretInput(payment.webhookSecret);
    const isSameConfiguredKey =
      payment.configured && payment.savedKeyId && cleanKeyId === payment.savedKeyId;

    if (!cleanKeyId) {
      toast.error('Razorpay Key ID is required when configuring payments.');
      return;
    }
    if (!/^rzp_(?:test|live)_[a-zA-Z0-9]+$/.test(cleanKeyId)) {
      toast.error('Razorpay Key ID must start with rzp_test_ or rzp_live_.');
      return;
    }
    if (!isSameConfiguredKey && !cleanKeySecret) {
      toast.error('Razorpay Key Secret is required when configuring payments.');
      return;
    }
    if (!isSameConfiguredKey && !cleanWebhookSecret) {
      toast.error('Razorpay Webhook Secret is required when configuring payments.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        keyId: cleanKeyId,
        ...(cleanKeySecret ? { keySecret: cleanKeySecret } : {}),
        ...(cleanWebhookSecret ? { webhookSecret: cleanWebhookSecret } : {}),
        preserveExisting: Boolean(isSameConfiguredKey),
      };

      const { data } = await api.patch('/cafe/settings/payment-gateway', payload);
      const isConfigured = Boolean(data.payment?.configured);
      setPayment({
        keyId: data.payment?.keyId || '',
        savedKeyId: data.payment?.keyId || '',
        keySecret: '',
        webhookSecret: '',
        configured: isConfigured,
        hasKeySecret: Boolean(data.payment?.hasKeySecret ?? isConfigured),
        hasWebhookSecret: Boolean(data.payment?.hasWebhookSecret ?? isConfigured),
      });
      setEditingCredentials(!isConfigured);
      setConfirmDisconnect(false);
      setIsDirty(false);
      toast.success('Payment gateway settings saved securely!');
    } catch (error) {
      const msg =
        (typeof error.response?.data?.error === 'string'
          ? error.response.data.error
          : error.response?.data?.error?.message) ||
        error.message ||
        'Could not update Razorpay credentials.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const disconnectPaymentGateway = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch('/cafe/settings/payment-gateway', { clear: true });
      setPayment({
        keyId: data.payment?.keyId || '',
        savedKeyId: '',
        keySecret: '',
        webhookSecret: '',
        configured: false,
        hasKeySecret: false,
        hasWebhookSecret: false,
      });
      setEditingCredentials(true);
      setConfirmDisconnect(false);
      setIsDirty(false);
      toast.success('Razorpay gateway disconnected.');
    } catch (error) {
      const msg =
        (typeof error.response?.data?.error === 'string'
          ? error.response.data.error
          : error.response?.data?.error?.message) ||
        error.message ||
        'Could not disconnect Razorpay gateway.';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTabSave = (event) => {
    if (activeTab === 'brand') {
      document.getElementById('appearance-branding-form')?.requestSubmit();
      return;
    }
    if (activeTab === 'payments') {
      savePaymentSettings(event);
      return;
    }
    if (activeTab === 'qr') return;
    saveGeneralSettings(event);
  };

  // Keyboard shortcut Ctrl+S / Cmd+S
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        if (activeTab === 'qr') return;
        e.preventDefault();
        handleTabSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, settings, payment, schedule]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-3 border-theme-border border-t-theme-primary" />
      </div>
    );
  }

  const navItems = [
    { id: 'brand', label: 'Appearance & Branding', icon: Palette },
    { id: 'tax', label: 'Tax, Currency & Contact', icon: Percent },
    { id: 'hours', label: 'Opening Hours', icon: Clock },
    { id: 'tables', label: 'Tables & Floor Plan', icon: Layers },
    { id: 'payments', label: 'Payment Gateway', icon: CreditCard },
    { id: 'qr', label: 'QR & Digital Ordering', icon: QrCode },
  ];

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-24">
      {/* Page Header */}
      <PageHeader
        title="Café Settings"
        subtitle="Customize your café branding, 12 color themes or custom HEX palette, regional taxation, and payment gateways."
        breadcrumbs={[
          { label: 'Admin', to: '/dashboard' },
          { label: 'Settings', to: '/settings' },
          ...(activeTab === 'brand' ? [{ label: 'Appearance & Branding' }] : []),
        ]}
        actions={
          <div className="flex items-center gap-2">
            {activeTab !== 'brand' && activeTab !== 'qr' && (
              <button
                type="button"
                onClick={handleTabSave}
                disabled={saving}
                className="btn-primary rounded-xl px-4 py-2 text-xs font-bold shadow-md flex items-center gap-1.5"
              >
                {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                <span>{saving ? 'Saving...' : 'Save Settings'}</span>
              </button>
            )}
            <a
              href={env.customerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-hover-bg shadow-2xs transition"
              title="Open Live Customer Storefront"
            >
              <ExternalLink size={14} className="text-theme-primary-text" />
              <span>Live Storefront ↗</span>
            </a>
          </div>
        }
      />

      {/* Main 2-column layout: Left sub-navigation + Right active section panel */}
      <div className="grid gap-6 md:grid-cols-4 items-start">
        {/* Left Sub-nav */}
        <div className="md:col-span-1 flex md:flex-col overflow-x-auto gap-1.5 p-2 bg-theme-surface rounded-2xl md:rounded-3xl border border-theme-border shadow-xs no-scrollbar touch-scroll">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                style={
                  isActive
                    ? {
                        background: 'var(--theme-sidebar-active)',
                        color: 'var(--theme-sidebar-active-foreground)',
                      }
                    : undefined
                }
                className={`flex items-center gap-2 rounded-xl md:rounded-2xl px-3 py-2 md:px-3.5 md:py-2.5 text-xs font-bold transition text-left shrink-0 md:shrink md:w-full whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'shadow-xs'
                    : 'text-theme-text-secondary hover:bg-theme-primary-subtle hover:text-theme-primary-text bg-theme-background md:bg-transparent'
                }`}
              >
                <Icon
                  size={15}
                  style={isActive ? { color: 'var(--theme-sidebar-active-foreground)' } : undefined}
                  className={isActive ? '' : 'text-theme-text-muted'}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Section Content */}
        <div className="md:col-span-3 space-y-6">
          {/* TAB 1: APPEARANCE & BRANDING */}
          {activeTab === 'brand' && (
            <AppearanceBrandingPanel
              onDirtyChange={setBrandDirty}
              onSavingChange={setBrandSaving}
              onSaved={(data) => {
                if (data?.tenant) {
                  const b = data.branding || data.tenant.branding || {};
                  setSettings((prev) => ({
                    ...prev,
                    cafeName: data.tenant.name || prev.cafeName,
                    logoUrl: data.tenant.logoUrl ?? prev.logoUrl,
                    tagline: data.tenant.tagline ?? prev.tagline,
                    theme: b.theme || data.tenant.theme || prev.theme,
                    appearance: b.appearance || data.tenant.appearance || prev.appearance,
                    primaryColor: b.primaryColor || data.tenant.primaryColor || prev.primaryColor,
                    accentColor: b.accentColor || data.tenant.accentColor || prev.accentColor,
                    useCustomPrimary: Boolean(b.useCustomPrimary ?? prev.useCustomPrimary),
                  }));
                }
              }}
            />
          )}

          {/* TAB 2: TAX, CURRENCY & CONTACT */}
          {activeTab === 'tax' && (
            <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-6">
              <div>
                <h3 className="font-display text-lg font-bold text-theme-text-primary">
                  Tax, Currency &amp; Outlet Contact
                </h3>
                <p className="text-xs text-theme-text-secondary">
                  Regional settings printed on customer receipts and used in daily tax settlement.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                    Currency *
                  </label>
                  <select
                    value={settings.currency}
                    onChange={(e) => updateSetting('currency', e.target.value)}
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-input-text focus:border-theme-primary focus:outline-none font-medium"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                    Timezone *
                  </label>
                  <select
                    value={settings.timezone}
                    onChange={(e) => updateSetting('timezone', e.target.value)}
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-input-text focus:border-theme-primary focus:outline-none font-medium"
                  >
                    {TIMEZONE_OPTIONS.map((t) => (
                      <option key={t.tz} value={t.tz}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                    GSTIN / Tax Registration No.
                  </label>
                  <input
                    type="text"
                    value={settings.gstNumber || ''}
                    onChange={(e) => updateSetting('gstNumber', e.target.value.toUpperCase())}
                    placeholder="e.g. 24ABCDE1234F1Z5"
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs font-mono uppercase text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                    GST Rate (% applied on bills)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    step="0.5"
                    value={settings.taxRate}
                    onChange={(e) => updateSetting('taxRate', Number(e.target.value))}
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-input-text focus:border-theme-primary focus:outline-none"
                  />
                </div>
              </div>

              {/* Physical Address & Contact */}
              <div className="space-y-4 pt-4 border-t border-theme-divider">
                <div>
                  <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                    Storefront Physical Address
                  </label>
                  <textarea
                    rows={2}
                    value={settings.address || ''}
                    onChange={(e) => updateSetting('address', e.target.value)}
                    placeholder="Shop 4, Ground Floor, Indiranagar 100ft Road, Bengaluru, Karnataka"
                    className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                      Support Email
                    </label>
                    <input
                      type="email"
                      value={settings.contactEmail || ''}
                      onChange={(e) => updateSetting('contactEmail', e.target.value)}
                      placeholder="support@brewhauscafe.com"
                      className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                      Support Phone / WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={settings.contactPhone || ''}
                      onChange={(e) => updateSetting('contactPhone', e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: OPENING HOURS */}
          {activeTab === 'hours' && (
            <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-theme-text-primary">
                    Weekly Operating Hours
                  </h3>
                  <p className="text-xs text-theme-text-secondary">
                    Tables will only accept QR orders during operating hours.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyMondayToAll}
                  className="rounded-xl border border-theme-border bg-theme-background px-3 py-1.5 text-xs font-semibold text-theme-text-primary hover:bg-theme-hover-bg transition cursor-pointer"
                >
                  Copy Monday to All Days
                </button>
              </div>

              <div className="divide-y divide-theme-divider">
                {DAYS_OF_WEEK.map(({ key, label }) => {
                  const day = schedule[key] || { open: true, from: '09:00', to: '22:00' };
                  return (
                    <div key={key} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="w-28 font-bold text-theme-text-primary">
                        {label}
                      </div>

                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={day.open}
                            onChange={(e) => handleScheduleChange(key, 'open', e.target.checked)}
                            className="rounded border-theme-border text-theme-primary accent-[var(--theme-primary)] focus:ring-[var(--theme-focus-ring)]"
                          />
                          <span className={day.open ? 'font-semibold text-theme-success-text' : 'text-theme-text-muted'}>
                            {day.open ? 'Open' : 'Closed'}
                          </span>
                        </label>

                        {day.open && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="time"
                              value={day.from}
                              onChange={(e) => handleScheduleChange(key, 'from', e.target.value)}
                              className="rounded-lg border border-theme-input-border bg-theme-input-bg px-2 py-1 text-xs text-theme-input-text focus:border-theme-primary focus:outline-none"
                            />
                            <span className="text-theme-text-muted">to</span>
                            <input
                              type="time"
                              value={day.to}
                              onChange={(e) => handleScheduleChange(key, 'to', e.target.value)}
                              className="rounded-lg border border-theme-input-border bg-theme-input-bg px-2 py-1 text-xs text-theme-input-text focus:border-theme-primary focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB: TABLES & FLOOR PLAN */}
          {activeTab === 'tables' && (
            <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-6">
              <div>
                <h3 className="font-display text-lg font-bold text-theme-text-primary">
                  Tables &amp; Floor Plan Lifecycle
                </h3>
                <p className="text-xs text-theme-text-secondary">
                  Control how tables transition between Occupied, Cleaning, and Available states after customer checkout.
                </p>
              </div>

              <div className="space-y-5">
                <div className="rounded-2xl border border-theme-border bg-theme-background p-4 flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <label className="text-xs font-bold text-theme-text-primary block">
                      Enable Cleaning Step
                    </label>
                    <p className="text-xs text-theme-text-secondary">
                      When enabled, tables move to &quot;Cleaning&quot; after payment so staff can sanitize before new guests arrive.
                      If disabled, paid tables move immediately to &quot;Available&quot;.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={settings.tableSettings?.cleaningStepEnabled !== false}
                      onChange={(e) => {
                        updateSetting('tableSettings', {
                          ...(settings.tableSettings || {}),
                          cleaningStepEnabled: e.target.checked,
                        });
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-theme-surface-elevated border border-theme-border peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[var(--theme-focus-ring)] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-theme-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-theme-primary peer-checked:border-theme-primary"></div>
                  </label>
                </div>

                <div className="rounded-2xl border border-theme-border bg-theme-background p-4 space-y-2">
                  <div>
                    <label className="text-xs font-bold text-theme-text-primary block">
                      Auto-Release Table (Minutes)
                    </label>
                    <p className="text-xs text-theme-text-secondary">
                      Automatically free a table from &quot;Cleaning&quot; to &quot;Available&quot; N minutes after payment.
                      Set to 0 to disable auto-release and require manual staff clearance.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <input
                      type="number"
                      min="0"
                      max="120"
                      value={settings.tableSettings?.autoReleaseMinutes ?? 5}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(120, Number(e.target.value) || 0));
                        updateSetting('tableSettings', {
                          ...(settings.tableSettings || {}),
                          autoReleaseMinutes: val,
                        });
                      }}
                      className="w-28 rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                    />
                    <span className="text-xs font-medium text-theme-text-secondary">minutes after payment (default: 5 min)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PAYMENT GATEWAY (RAZORPAY) */}
          {activeTab === 'payments' && (
            <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-6">
              <div>
                <h3 className="font-display text-lg font-bold text-theme-text-primary">
                  Razorpay Payment Gateway Setup
                </h3>
                <p className="text-xs text-theme-text-secondary">
                  Enable instant UPI, Google Pay, PhonePe, Paytm, and credit cards directly into your café bank account.
                </p>
              </div>

              {payment.configured ? (
                <div className="rounded-2xl border border-theme-success-border bg-theme-success-bg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-theme-surface text-theme-success-text border border-theme-success-border">
                        <ShieldCheck size={20} />
                      </span>
                      <div>
                        <p className="font-bold text-xs text-theme-success-text">Razorpay Integration Active</p>
                        <p className="text-[11px] text-theme-success-text font-mono opacity-90">Key ID: {payment.savedKeyId || payment.keyId}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCredentials((prev) => !prev);
                          setPayment((cur) => ({ ...cur, keySecret: '', webhookSecret: '' }));
                        }}
                        className="rounded-xl border border-theme-success-border bg-theme-surface px-3 py-1.5 text-xs font-semibold text-theme-success-text hover:opacity-90 transition cursor-pointer"
                      >
                        {editingCredentials ? 'Cancel Update' : 'Update Credentials'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDisconnect(true)}
                        className="rounded-xl border border-theme-danger-border bg-theme-surface px-3 py-1.5 text-xs font-semibold text-theme-danger-text hover:bg-theme-danger-bg transition cursor-pointer"
                      >
                        Disconnect
                      </button>
                    </div>
                  </div>

                  {!editingCredentials && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-theme-success-border text-xs">
                      <div className="rounded-xl bg-theme-surface px-3 py-2 border border-theme-success-border">
                        <span className="block text-[10px] font-bold uppercase tracking-wide text-theme-success-text">Razorpay Key Secret</span>
                        <span className="font-mono text-theme-text-primary">••••••••••••••••••••••••</span>
                      </div>
                      <div className="rounded-xl bg-theme-surface px-3 py-2 border border-theme-success-border">
                        <span className="block text-[10px] font-bold uppercase tracking-wide text-theme-success-text">Webhook Secret</span>
                        <span className="font-mono text-theme-text-primary">••••••••••••••••••••••••</span>
                      </div>
                    </div>
                  )}

                  {confirmDisconnect && (
                    <div className="rounded-xl border border-theme-danger-border bg-theme-danger-bg p-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-theme-danger-text">
                        Disconnect Razorpay? Online UPI/card checkout will revert to Cash until reconfigured.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDisconnect(false)}
                          className="rounded-lg border border-theme-border bg-theme-surface px-3 py-1 text-xs font-semibold text-theme-text-primary hover:bg-theme-hover-bg cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={disconnectPaymentGateway}
                          disabled={saving}
                          className="rounded-lg bg-theme-danger px-3 py-1 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
                        >
                          Confirm Disconnect
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-4">
                  <p className="text-xs text-theme-warning-text font-semibold">
                    No custom payment gateway attached. Dine-in orders will default to Counter Cash settlement.
                  </p>
                </div>
              )}

              {(!payment.configured || editingCredentials) && (
                <div className="space-y-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                      Razorpay Key ID (rzp_test_... or rzp_live_...)
                    </label>
                    <input
                      type="text"
                      value={payment.keyId}
                      onChange={(e) => {
                        setPayment((cur) => ({ ...cur, keyId: e.target.value }));
                        setIsDirty(true);
                      }}
                      placeholder="rzp_live_xxxxxxxxxxxxxxxx"
                      className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs font-mono text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                      Razorpay Key Secret
                    </label>
                    <div className="relative">
                      <input
                        type={showKeySecret ? 'text' : 'password'}
                        value={payment.keySecret}
                        onChange={(e) => {
                          setPayment((cur) => ({ ...cur, keySecret: e.target.value }));
                          setIsDirty(true);
                        }}
                        placeholder={
                          payment.configured && payment.keyId.trim() === payment.savedKeyId
                            ? 'Leave blank to keep existing configured Key Secret'
                            : 'Enter Razorpay Key Secret'
                        }
                        className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs font-mono text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKeySecret(!showKeySecret)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-theme-text-muted hover:text-theme-text-primary cursor-pointer"
                      >
                        {showKeySecret ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-theme-text-primary mb-1">
                      Webhook Secret
                    </label>
                    <div className="relative">
                      <input
                        type={showWebhookSecret ? 'text' : 'password'}
                        value={payment.webhookSecret}
                        onChange={(e) => {
                          setPayment((cur) => ({ ...cur, webhookSecret: e.target.value }));
                          setIsDirty(true);
                        }}
                        placeholder={
                          payment.configured && payment.keyId.trim() === payment.savedKeyId
                            ? 'Leave blank to keep existing configured Webhook Secret'
                            : 'Enter Razorpay Webhook Secret'
                        }
                        className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs font-mono text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWebhookSecret(!showWebhookSecret)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-theme-text-muted hover:text-theme-text-primary cursor-pointer"
                      >
                        {showWebhookSecret ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: QR & ORDERING PREFERENCES */}
          {activeTab === 'qr' && (
            <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-5">
              <div>
                <h3 className="text-base font-semibold text-theme-text-primary">
                  QR Table Ordering Defaults
                </h3>
                <p className="text-xs text-theme-text-secondary mt-1">
                  Active platform defaults for your customer QR menu. Configurable table timeouts and cleaning steps are managed under Tables &amp; Floor Plan.
                </p>
              </div>

              <div className="divide-y divide-theme-divider rounded-xl border border-theme-border">
                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-theme-text-primary">Order notes &amp; cooking instructions</p>
                    <p className="text-xs text-theme-text-muted mt-0.5">Guests can attach preparation notes to items at checkout.</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-theme-success-bg border border-theme-success-border px-2.5 py-0.5 text-[11px] font-medium text-theme-success-text">
                    Enabled
                  </span>
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-theme-text-primary">Call Waiter &amp; Request Bill actions</p>
                    <p className="text-xs text-theme-text-muted mt-0.5">Guests on active table sessions can alert staff from their phone.</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-theme-success-bg border border-theme-success-border px-2.5 py-0.5 text-[11px] font-medium text-theme-success-text">
                    Enabled
                  </span>
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-theme-text-primary">Signed QR table sessions</p>
                    <p className="text-xs text-theme-text-muted mt-0.5">Table QR codes are cryptographically signed to prevent tampering.</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-theme-success-bg border border-theme-success-border px-2.5 py-0.5 text-[11px] font-medium text-theme-success-text">
                    Enforced
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Save Bar with Dirty State & Ctrl+S indicator */}
      {activeTab !== 'qr' && (activeTab !== 'payments' || !payment.configured || editingCredentials) && (
        <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-40 bg-theme-surface/95 backdrop-blur-md border-t border-theme-border py-2.5 sm:py-3.5 px-3 sm:px-6 shadow-lg">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-theme-text-secondary">
              {(activeTab === 'brand' ? brandDirty : isDirty) ? (
                <span className="flex items-center gap-1.5 text-theme-warning-text font-semibold">
                  <span className="h-2 w-2 rounded-full bg-theme-warning animate-pulse" />
                  Unsaved changes
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-theme-success-text font-semibold">
                  <CheckCircle2 size={14} />
                  All changes saved
                </span>
              )}
              <span className="hidden sm:inline text-theme-text-muted">· Shortcut: Press Ctrl+S to save</span>
            </div>

            <div className="flex items-center gap-3">
              {activeTab === 'brand' ? (
                <button
                  type="submit"
                  form="appearance-branding-form"
                  disabled={brandSaving}
                  className="btn-primary rounded-xl px-6 py-2.5 text-xs font-bold shadow-md flex items-center gap-2"
                >
                  {brandSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>{brandSaving ? 'Saving...' : 'Save Settings'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleTabSave}
                  disabled={saving}
                  className="btn-primary rounded-xl px-6 py-2.5 text-xs font-bold shadow-md flex items-center gap-2"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>{saving ? 'Saving...' : 'Save Settings'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
