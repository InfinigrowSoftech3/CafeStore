import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Palette, UtensilsCrossed, LayoutGrid, Key, QrCode,
  CheckCircle2, ArrowRight, ArrowLeft, Download, ExternalLink,
  Loader2, Sparkles, AlertCircle, Check,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  CAFE_THEME_LIST,
  CUSTOM_THEME_ID,
  generateThemeScaleFromHex,
  getThemeTokens,
  isValidHex,
  normalizeHex,
  resolveThemeId,
} from '@cafe/shared';
import api from '../services/api';
import { useTenant } from '../context/TenantContext';
import {
  validateBranding,
  validatePayments,
  buildBrandingPayload,
  buildPaymentPayload,
  restoreWizardState,
} from '../utils/wizardValidation';

const STEPS = [
  { id: 'branding', label: 'Branding', icon: Palette, desc: 'Colors & Style' },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed, desc: 'Starter Items' },
  { id: 'tables', label: 'Tables', icon: LayoutGrid, desc: 'Floor & Capacity' },
  { id: 'payments', label: 'Payments', icon: Key, desc: 'Razorpay Keys' },
  { id: 'qrcode', label: 'First QR', icon: QrCode, desc: 'Print & Test' },
];

const DEFAULT_PALETTE = getThemeTokens('emerald', 'light').palette;

export default function SetupWizardPage() {
  const navigate = useNavigate();
  const tenant = useTenant();

  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [completedSteps, setCompletedSteps] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  // Branding State
  const [cafeName, setCafeName] = useState('');
  const [themeId, setThemeId] = useState('emerald');
  const [appearance, setAppearance] = useState('light');
  const [useCustomPrimary, setUseCustomPrimary] = useState(false);
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_PALETTE.primary);
  const [accentColor, setAccentColor] = useState(DEFAULT_PALETTE.accent);
  const [address, setAddress] = useState('');

  // Menu State
  const [products, setProducts] = useState([]);

  // Tables State
  const [tables, setTables] = useState([]);

  // Payments State
  const [keyId, setKeyId] = useState('');
  const [savedKeyId, setSavedKeyId] = useState('');
  const [paymentConfigured, setPaymentConfigured] = useState(false);
  const [keySecret, setKeySecret] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');

  const clearErrors = () => {
    setError('');
    setFieldErrors({});
  };

  // Load existing café data & restore progress
  useEffect(() => {
    const loadInitialData = async () => {
      setLoading(true);
      clearErrors();
      try {
        const [settingsRes, productsRes, tablesRes] = await Promise.all([
          api.get('/tenant/settings').catch(() => ({ data: { tenant: {}, payment: {} } })),
          api.get('/menu?limit=100').catch(() => ({ data: { products: [] } })),
          api.get('/tables?limit=100').catch(() => ({ data: { tables: [] } })),
        ]);

        const tenantObj = settingsRes.data?.tenant || {};
        const tenantSettings = tenantObj.settings || {};
        const tenantBranding = tenantObj.branding || {};
        const paymentData = settingsRes.data?.payment || {};
        const prods = productsRes.data?.products || [];
        const tbls = tablesRes.data?.tables || [];

        const restored = restoreWizardState({
          tenantSettings,
          tenantName: tenantObj.name || tenant.name || '',
          paymentData,
          products: prods,
          tables: tbls,
        });

        const resolvedTheme = resolveThemeId(tenantBranding.theme || tenantObj.theme || 'emerald');
        const resolvedAppearance = (tenantBranding.appearance || tenantObj.appearance) === 'dark' ? 'dark' : 'light';
        const presetPalette = getThemeTokens(resolvedTheme, resolvedAppearance).palette;
        const rawPrimary = tenantSettings.primaryColor || tenantBranding.primaryColor || '';
        const effectivePrimary = rawPrimary ? normalizeHex(rawPrimary, presetPalette.primary) : presetPalette.primary;
        const effectiveAccent = tenantSettings.accentColor || tenantBranding.accentColor || presetPalette.accent;
        const effectiveUseCustom =
          resolvedTheme === CUSTOM_THEME_ID ||
          tenantBranding.useCustomPrimary === true ||
          Boolean(
            rawPrimary &&
              tenantBranding.useCustomPrimary !== false &&
              effectivePrimary !== normalizeHex(presetPalette.primary, '')
          );

        setCafeName(restored.cafeName);
        setThemeId(resolvedTheme);
        setAppearance(resolvedAppearance);
        setPrimaryColor(effectivePrimary);
        setAccentColor(effectiveAccent);
        setUseCustomPrimary(effectiveUseCustom);
        setAddress(restored.address);
        if (restored.keyId) {
          setKeyId(restored.keyId);
          setSavedKeyId(restored.keyId);
        }
        setPaymentConfigured(Boolean(paymentData.configured));

        setProducts(prods);
        setTables(tbls);

        setCompletedSteps(restored.completedSteps);

        if (restored.savedStep) {
          const stepIdx = STEPS.findIndex((s) => s.id === restored.savedStep);
          if (stepIdx !== -1) {
            setCurrentStepIndex(stepIdx);
          }
        }
      } catch {
        setError('Failed to load initial café settings.');
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, [tenant]);

  const handleSelectPreset = (themeItem) => {
    const palette = themeItem[appearance === 'dark' ? 'dark' : 'light'];
    setThemeId(themeItem.id);
    setPrimaryColor(palette.primary);
    setAccentColor(palette.accent);
    setUseCustomPrimary(false);
  };

  const handleCustomPrimaryChange = (value) => {
    setPrimaryColor(value);
    if (isValidHex(value)) {
      const normalized = normalizeHex(value, DEFAULT_PALETTE.primary);
      const scale = generateThemeScaleFromHex(normalized, appearance);
      setThemeId(CUSTOM_THEME_ID);
      setAccentColor(scale.accent);
      setUseCustomPrimary(true);
    }
  };

  const handleNext = async () => {
    clearErrors();
    const step = STEPS[currentStepIndex].id;

    if (step === 'branding') {
      const validation = validateBranding({ cafeName });
      if (!validation.valid) {
        setFieldErrors(validation.errors);
        return;
      }

      if (useCustomPrimary && !isValidHex(primaryColor)) {
        setFieldErrors({ primaryColor: 'Please enter a valid 6-digit hex color.' });
        return;
      }

      const normalizedPrimary = normalizeHex(primaryColor, DEFAULT_PALETTE.primary);
      const normalizedAccent = normalizeHex(accentColor, DEFAULT_PALETTE.accent);
      const effectiveTheme = useCustomPrimary ? CUSTOM_THEME_ID : themeId;

      setSaving(true);
      try {
        const basePayload = buildBrandingPayload({
          cafeName,
          primaryColor: normalizedPrimary,
          accentColor: normalizedAccent,
          address,
          completedSteps: Array.from(completedSteps),
        });

        const payload = {
          settings: {
            ...basePayload.settings,
            theme: effectiveTheme,
            appearance,
            appearanceMode: appearance,
            useCustomPrimary: Boolean(useCustomPrimary || effectiveTheme === CUSTOM_THEME_ID),
          },
        };

        const { data } = await api.patch('/tenant/settings', payload);
        const updatedDone = new Set([...completedSteps, 'branding']);
        setCompletedSteps(updatedDone);

        if (tenant?.commitTenantBranding && data?.tenant) {
          tenant.commitTenantBranding(data.tenant, { broadcast: true });
        } else if (tenant?.setBranding) {
          tenant.setBranding({
            name: cafeName.trim(),
            theme: effectiveTheme,
            appearance,
            primaryColor: normalizedPrimary,
            accentColor: normalizedAccent,
            useCustomPrimary: Boolean(useCustomPrimary || effectiveTheme === CUSTOM_THEME_ID),
          });
        }
      } catch (err) {
        const field = err.response?.data?.field;
        const msg = err.response?.data?.error || err.message || 'Could not save branding settings.';
        if (field) {
          setFieldErrors({ [field]: msg });
        } else {
          setError(msg);
        }
        setSaving(false);
        return;
      }
      setSaving(false);
    } else if (step === 'menu') {
      setSaving(true);
      try {
        const updatedDone = new Set([...completedSteps, 'menu']);
        await api.patch('/tenant/settings', {
          wizardProgress: {
            completedSteps: Array.from(updatedDone),
            currentStep: 'tables',
          },
        });
        setCompletedSteps(updatedDone);
      } catch {
        // non-blocking progress save
      }
      setSaving(false);
    } else if (step === 'tables') {
      setSaving(true);
      try {
        const updatedDone = new Set([...completedSteps, 'tables']);
        await api.patch('/tenant/settings', {
          wizardProgress: {
            completedSteps: Array.from(updatedDone),
            currentStep: 'payments',
          },
        });
        setCompletedSteps(updatedDone);
      } catch {
        // non-blocking progress save
      }
      setSaving(false);
    } else if (step === 'payments') {
      const validation = validatePayments({
        keyId,
        keySecret,
        webhookSecret,
        alreadyConfigured: paymentConfigured,
        savedKeyId,
      });
      if (!validation.valid) {
        setFieldErrors(validation.errors);
        return;
      }

      setSaving(true);
      try {
        const payload = buildPaymentPayload({
          keyId,
          keySecret,
          webhookSecret,
          completedSteps: Array.from(completedSteps),
          alreadyConfigured: paymentConfigured,
          savedKeyId,
        });

        await api.patch('/tenant/settings', payload);
        setSavedKeyId(String(keyId || '').trim());
        setPaymentConfigured(Boolean(keyId && (keySecret || paymentConfigured)));
        const updatedDone = new Set([...completedSteps, 'payments']);
        setCompletedSteps(updatedDone);
      } catch (err) {
        const field = err.response?.data?.field;
        const msg = err.response?.data?.error || err.message || 'Failed to update payment keys.';
        if (field) {
          setFieldErrors({ [field]: msg });
        } else {
          setError(msg);
        }
        setSaving(false);
        return;
      }
      setSaving(false);
    }

    if (currentStepIndex < STEPS.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
    } else {
      navigate('/dashboard');
    }
  };

  const handlePrev = () => {
    clearErrors();
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleStepClick = (index) => {
    const targetStep = STEPS[index].id;
    if (completedSteps.has(targetStep) || index <= currentStepIndex) {
      clearErrors();
      setCurrentStepIndex(index);
    }
  };

  const firstTable = tables[0];
  const previewPrimaryHex = isValidHex(primaryColor)
    ? normalizeHex(primaryColor, DEFAULT_PALETTE.primary)
    : DEFAULT_PALETTE.primary;
  const previewScale = generateThemeScaleFromHex(previewPrimaryHex, appearance);

  return (
    <div className="min-h-screen bg-theme-background text-theme-text-primary pb-16">
      {/* Top Header */}
      <header className="border-b border-theme-border bg-theme-surface sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-none bg-theme-primary flex items-center justify-center text-theme-primary-foreground font-bold shadow-sm">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-theme-text-primary">{tenant.name || 'Your Café'}</div>
              <div className="text-[11px] text-theme-text-secondary">Quick Setup Wizard</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="text-xs text-theme-text-secondary hover:text-theme-text-primary font-semibold px-3 py-1.5 rounded-none border border-theme-border hover:bg-theme-hover-bg transition cursor-pointer"
          >
            Skip to Dashboard
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-8">
        {/* Step Progress Bar */}
        <div className="mb-8">
          <div className="grid grid-cols-5 gap-2 sm:gap-4">
            {STEPS.map((s, idx) => {
              const Icon = s.icon;
              const isDone = completedSteps.has(s.id) || idx < currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              const canClick = isDone || idx <= currentStepIndex;
              return (
                <button
                  type="button"
                  key={s.id}
                  onClick={() => handleStepClick(idx)}
                  disabled={!canClick}
                  className={`flex flex-col items-center text-center p-2 rounded-none transition border ${
                    canClick ? 'cursor-pointer hover:border-theme-primary-border' : 'cursor-default'
                  } ${
                    isCurrent
                      ? 'border-theme-primary bg-theme-primary-subtle shadow-sm'
                      : isDone
                      ? 'border-theme-primary-border bg-theme-primary/[0.06]'
                      : 'border-transparent text-theme-text-muted'
                  }`}
                >
                  <div
                    className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold mb-1.5 transition ${
                      isDone || isCurrent
                        ? 'bg-theme-primary text-theme-primary-foreground'
                        : 'bg-theme-surface-elevated text-theme-text-muted'
                    }`}
                  >
                    {isDone ? <CheckCircle2 size={18} /> : <Icon size={16} />}
                  </div>
                  <span className={`text-xs font-semibold hidden sm:block ${isCurrent ? 'text-theme-primary-text' : 'text-theme-text-secondary'}`}>
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-none border border-theme-danger-border bg-theme-danger-bg p-4 text-sm text-theme-danger-text">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Wizard Card */}
        <div className="rounded-none border border-theme-border bg-theme-surface p-6 sm:p-10 shadow-xl">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-theme-text-muted">
              <Loader2 size={32} className="animate-spin text-theme-primary mb-3" />
              <p className="text-sm">Loading your starter configuration...</p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {/* Step 1: Branding */}
              {STEPS[currentStepIndex].id === 'branding' && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-2xl font-bold font-display text-theme-text-primary">Customize Your Brand</h2>
                    <p className="text-sm text-theme-text-secondary mt-1">
                      Choose the visual style your customers will see when scanning table QR codes.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-2">
                        Display Café Name
                      </label>
                      <input
                        type="text"
                        value={cafeName}
                        onChange={(e) => {
                          setCafeName(e.target.value);
                          if (fieldErrors.cafeName) {
                            setFieldErrors((prev) => ({ ...prev, cafeName: '' }));
                          }
                        }}
                        placeholder="Velvet Roast Coffee"
                        className={`w-full rounded-2xl border bg-theme-input-bg px-4 py-3 text-sm text-theme-input-text placeholder:text-theme-input-placeholder focus:outline-none focus:ring-4 ${
                          fieldErrors.cafeName
                            ? 'border-theme-danger bg-theme-danger-bg focus:border-theme-danger focus:ring-red-500/10'
                            : 'border-theme-input-border focus:border-theme-primary focus:ring-[var(--theme-focus-ring)]'
                        }`}
                      />
                      {fieldErrors.cafeName && (
                        <p className="mt-1.5 text-xs text-theme-danger-text font-medium flex items-center gap-1.5">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{fieldErrors.cafeName}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-2">
                        Café Address / Location
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="124 Coffee Lane, Downtown"
                        className="w-full rounded-2xl border border-theme-input-border bg-theme-input-bg px-4 py-3 text-sm text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none focus:ring-4 focus:ring-[var(--theme-focus-ring)]"
                      />
                    </div>
                  </div>

                  {/* Theme Presets from @cafe/shared */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-2.5">
                      Choose Theme Preset
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                      {CAFE_THEME_LIST.map((themeItem) => {
                        const p = themeItem[appearance === 'dark' ? 'dark' : 'light'];
                        const selected = !useCustomPrimary && themeId === themeItem.id;
                        return (
                          <button
                            key={themeItem.id}
                            type="button"
                            onClick={() => handleSelectPreset(themeItem)}
                            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition cursor-pointer ${
                              selected
                                ? 'border-theme-primary bg-theme-primary-subtle text-theme-primary-text ring-1 ring-[var(--theme-focus-ring)]'
                                : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:border-theme-border-strong hover:text-theme-text-primary'
                            }`}
                          >
                            <span
                              className="h-4 w-4 shrink-0 rounded-full border border-black/10 flex items-center justify-center"
                              style={{ backgroundColor: p.primary }}
                            >
                              {selected && <Check size={10} style={{ color: p.primaryForeground }} />}
                            </span>
                            <span className="truncate">{themeItem.name.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-2">
                        Primary Theme Color (Custom HEX)
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={previewPrimaryHex}
                          onChange={(e) => handleCustomPrimaryChange(e.target.value)}
                          className="h-11 w-16 cursor-pointer rounded-xl border border-theme-input-border bg-theme-input-bg p-1"
                        />
                        <input
                          type="text"
                          value={primaryColor}
                          maxLength={7}
                          onChange={(e) => handleCustomPrimaryChange(e.target.value)}
                          className="font-mono text-xs w-28 uppercase rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2.5 text-theme-input-text focus:border-theme-primary focus:outline-none"
                        />
                      </div>
                      {fieldErrors.primaryColor && (
                        <p className="mt-1.5 text-xs text-theme-danger-text font-medium">{fieldErrors.primaryColor}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-2">
                        Accent Theme Color
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={isValidHex(accentColor) ? normalizeHex(accentColor, DEFAULT_PALETTE.accent) : DEFAULT_PALETTE.accent}
                          onChange={(e) => setAccentColor(e.target.value)}
                          className="h-11 w-16 cursor-pointer rounded-xl border border-theme-input-border bg-theme-input-bg p-1"
                        />
                        <input
                          type="text"
                          value={accentColor}
                          maxLength={7}
                          onChange={(e) => setAccentColor(e.target.value)}
                          className="font-mono text-xs w-28 uppercase rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2.5 text-theme-input-text focus:border-theme-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Mobile Customer Preview */}
                  <div className="mt-6 rounded-2xl border border-theme-border bg-theme-background p-4">
                    <div className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-3">
                      Customer Experience Preview
                    </div>
                    <div className="rounded-xl bg-theme-surface p-4 shadow-sm border border-theme-border flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center font-bold shadow-sm"
                          style={{
                            backgroundColor: previewScale.primary,
                            color: previewScale.primaryForeground,
                          }}
                        >
                          ☕
                        </div>
                        <div>
                          <div className="font-bold text-sm text-theme-text-primary">{cafeName || 'Your Café'}</div>
                          <div className="text-xs text-theme-text-secondary">Scan &amp; Order from Table</div>
                        </div>
                      </div>
                      <div
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold shadow-sm"
                        style={{
                          backgroundColor: previewScale.primary,
                          color: previewScale.primaryForeground,
                        }}
                      >
                        Order Now
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 2: Starter Menu */}
              {STEPS[currentStepIndex].id === 'menu' && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold font-display text-theme-text-primary">Starter Menu Ready</h2>
                      <p className="text-sm text-theme-text-secondary mt-1">
                        We automatically provisioned starter categories and popular items for your café.
                      </p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 bg-theme-warning-bg text-theme-warning-text border border-theme-warning-border rounded-full">
                      {products.length} Items Live
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    {products.map((item) => (
                      <div key={item._id} className="rounded-2xl border border-theme-border p-4 bg-theme-background flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xl">☕</span>
                            <span className="text-xs font-bold text-theme-success-text bg-theme-success-bg px-2 py-0.5 rounded-md border border-theme-success-border">
                              ₹{item.price}
                            </span>
                          </div>
                          <div className="font-bold text-sm text-theme-text-primary">{item.name}</div>
                          <p className="text-xs text-theme-text-secondary mt-1 line-clamp-2">{item.description}</p>
                        </div>
                        <div className="mt-4 pt-2 border-t border-theme-divider flex items-center justify-between text-[11px] text-theme-text-secondary">
                          <span>Status: Available</span>
                          <span className="text-theme-primary-text font-medium">Ready</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-dashed border-theme-border-strong p-4 text-center">
                    <p className="text-xs text-theme-text-secondary">
                      You can add custom categories, modifiers, and high-res food photos later from the <strong>Products</strong> panel in your dashboard.
                    </p>
                  </div>
                </motion.div>
              )}

              {/* Step 3: Tables & Dining Setup */}
              {STEPS[currentStepIndex].id === 'tables' && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold font-display text-theme-text-primary">Floor Tables Configured</h2>
                      <p className="text-sm text-theme-text-secondary mt-1">
                        Each table has an HMAC-signed cryptographic QR code to prevent table spoofing.
                      </p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 bg-theme-warning-bg text-theme-warning-text border border-theme-warning-border rounded-full">
                      {tables.length} Tables Active
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    {tables.map((t) => (
                      <div key={t._id} className="rounded-2xl border border-theme-border p-5 bg-theme-background text-center">
                        <div className="h-12 w-12 mx-auto rounded-2xl bg-theme-primary-subtle border border-theme-primary-border flex items-center justify-center font-display font-bold text-lg text-theme-primary-text mb-2">
                          #{t.tableNumber}
                        </div>
                        <div className="font-bold text-sm text-theme-text-primary">{t.label || `Table ${t.tableNumber}`}</div>
                        <div className="text-xs text-theme-text-secondary mt-0.5">{t.seats || 4} Seats Capacity</div>
                        <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-theme-success-text bg-theme-success-bg border border-theme-success-border px-2.5 py-1 rounded-full">
                          <CheckCircle2 size={13} /> QR Verified
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-4 text-xs text-theme-warning-text flex items-start gap-3">
                    <Sparkles size={18} className="shrink-0 mt-0.5" />
                    <span>
                      Starter plan includes up to <strong>5 tables</strong>. You can expand to 25 tables anytime with the Pro plan in your Billing settings.
                    </span>
                  </div>
                </motion.div>
              )}

              {/* Step 4: Payments Configuration */}
              {STEPS[currentStepIndex].id === 'payments' && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  <div>
                    <h2 className="text-2xl font-bold font-display text-theme-text-primary">Online Payments Setup (Optional)</h2>
                    <p className="text-sm text-theme-text-secondary mt-1">
                      Connect your Razorpay account so diners can pay instantly via UPI, Cards, or NetBanking right from their table.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-theme-info-border bg-theme-info-bg p-4 text-xs text-theme-info-text">
                    💡 <strong>Optional Step:</strong> You can leave these fields blank to accept cash/counter orders right away, or enter your Razorpay API keys for online payments.
                  </div>

                  <div className="space-y-4 pt-2">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-1.5">
                        Razorpay Key ID
                      </label>
                      <input
                        type="text"
                        value={keyId}
                        onChange={(e) => {
                          setKeyId(e.target.value);
                          if (fieldErrors.keyId) {
                            setFieldErrors((prev) => ({ ...prev, keyId: '' }));
                          }
                        }}
                        placeholder="rzp_test_..."
                        className={`w-full rounded-2xl border bg-theme-input-bg px-4 py-3 text-sm font-mono text-theme-input-text placeholder:text-theme-input-placeholder focus:outline-none focus:ring-4 ${
                          fieldErrors.keyId
                            ? 'border-theme-danger bg-theme-danger-bg focus:border-theme-danger focus:ring-red-500/10'
                            : 'border-theme-input-border focus:border-theme-primary focus:ring-[var(--theme-focus-ring)]'
                        }`}
                      />
                      {fieldErrors.keyId && (
                        <p className="mt-1.5 text-xs text-theme-danger-text font-medium flex items-center gap-1.5">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{fieldErrors.keyId}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-1.5">
                        Razorpay Key Secret
                      </label>
                      <input
                        type="password"
                        value={keySecret}
                        onChange={(e) => {
                          setKeySecret(e.target.value);
                          if (fieldErrors.keySecret) {
                            setFieldErrors((prev) => ({ ...prev, keySecret: '' }));
                          }
                        }}
                        placeholder="••••••••••••••••"
                        className={`w-full rounded-2xl border bg-theme-input-bg px-4 py-3 text-sm font-mono text-theme-input-text placeholder:text-theme-input-placeholder focus:outline-none focus:ring-4 ${
                          fieldErrors.keySecret
                            ? 'border-theme-danger bg-theme-danger-bg focus:border-theme-danger focus:ring-red-500/10'
                            : 'border-theme-input-border focus:border-theme-primary focus:ring-[var(--theme-focus-ring)]'
                        }`}
                      />
                      {fieldErrors.keySecret && (
                        <p className="mt-1.5 text-xs text-theme-danger-text font-medium flex items-center gap-1.5">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{fieldErrors.keySecret}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-1.5">
                        Razorpay Webhook Secret
                      </label>
                      <input
                        type="password"
                        value={webhookSecret}
                        onChange={(e) => {
                          setWebhookSecret(e.target.value);
                          if (fieldErrors.webhookSecret) {
                            setFieldErrors((prev) => ({ ...prev, webhookSecret: '' }));
                          }
                        }}
                        placeholder="••••••••••••••••"
                        className={`w-full rounded-2xl border bg-theme-input-bg px-4 py-3 text-sm font-mono text-theme-input-text placeholder:text-theme-input-placeholder focus:outline-none focus:ring-4 ${
                          fieldErrors.webhookSecret
                            ? 'border-theme-danger bg-theme-danger-bg focus:border-theme-danger focus:ring-red-500/10'
                            : 'border-theme-input-border focus:border-theme-primary focus:ring-[var(--theme-focus-ring)]'
                        }`}
                      />
                      {fieldErrors.webhookSecret && (
                        <p className="mt-1.5 text-xs text-theme-danger-text font-medium flex items-center gap-1.5">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{fieldErrors.webhookSecret}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Step 5: First Table QR Code Download & Go Live */}
              {STEPS[currentStepIndex].id === 'qrcode' && (
                <motion.div
                  key="step-5"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6 text-center"
                >
                  <div>
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-theme-success-bg text-theme-success-text border border-theme-success-border">
                      <CheckCircle2 size={32} />
                    </div>
                    <h2 className="text-3xl font-extrabold font-display text-theme-text-primary">Your Café is Live!</h2>
                    <p className="text-sm text-theme-text-secondary max-w-md mx-auto mt-1">
                      Here is your Table 1 QR code. Customers can scan this code to browse your menu and place orders.
                    </p>
                  </div>

                  {firstTable ? (
                    <div className="max-w-xs mx-auto rounded-3xl border-2 border-theme-border-strong p-6 bg-theme-surface shadow-2xl">
                      <div className="font-display font-black text-xl tracking-tight text-theme-text-primary uppercase">
                        {tenant.name || 'Café'}
                      </div>
                      <div className="text-xs font-semibold text-theme-text-secondary mt-0.5">
                        {firstTable.label || 'Table 1'}
                      </div>

                      {/* Keep white background behind QR image for reliable scanning in dark mode */}
                      <div className="my-4 p-2 border border-theme-divider rounded-2xl bg-white flex justify-center">
                        {firstTable.qrCode ? (
                          <img
                            src={firstTable.qrCode}
                            alt="Table 1 QR Code"
                            className="w-48 h-48 object-contain"
                          />
                        ) : (
                          <div className="w-48 h-48 flex items-center justify-center text-slate-500">
                            QR Loading...
                          </div>
                        )}
                      </div>

                      <div className="text-[11px] font-bold uppercase tracking-wider text-theme-primary-text bg-theme-primary-subtle py-1.5 rounded-full border border-theme-primary-border">
                        Scan to View Menu &amp; Order
                      </div>

                      <div className="mt-4 flex flex-col gap-2">
                        {firstTable.qrCode && (
                          <a
                            href={firstTable.qrCode}
                            download={`${tenant.slug || 'cafe'}-table-1-qr.png`}
                            className="inline-flex items-center justify-center gap-2 rounded-md bg-theme-primary px-4 py-2.5 text-xs font-bold text-theme-primary-foreground hover:bg-theme-primary-hover transition shadow-xs"
                          >
                            <Download size={14} /> Download QR (.png)
                          </a>
                        )}

                        {firstTable.qrUrl && (
                          <a
                            href={firstTable.qrUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 text-xs text-theme-primary-text hover:underline font-semibold py-1"
                          >
                            Open Customer Menu <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-theme-text-muted">Generating QR code...</div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}

          {/* Navigation Controls */}
          <div className="mt-10 pt-6 border-t border-theme-border flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentStepIndex === 0 || saving}
              className="inline-flex items-center gap-2 rounded-none border border-theme-border px-4 py-2.5 text-xs font-bold text-theme-text-primary hover:bg-theme-hover-bg disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md bg-theme-primary hover:bg-theme-primary-hover px-6 py-2.5 text-xs font-bold text-theme-primary-foreground shadow-md disabled:opacity-60 transition cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Saving...
                </>
              ) : currentStepIndex === STEPS.length - 1 ? (
                <>
                  Go to Dashboard <CheckCircle2 size={16} />
                </>
              ) : (
                <>
                  Next Step <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
