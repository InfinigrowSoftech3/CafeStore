import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Palette, UtensilsCrossed, LayoutGrid, Key, QrCode,
  CheckCircle2, ArrowRight, ArrowLeft, Download, ExternalLink,
  Loader2, Sparkles, Plus, AlertCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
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
  const [primaryColor, setPrimaryColor] = useState('#c96b18');
  const [accentColor, setAccentColor] = useState('#1a0f08');
  const [address, setAddress] = useState('');

  // Menu State
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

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
        const [settingsRes, productsRes, categoriesRes, tablesRes] = await Promise.all([
          api.get('/tenant/settings').catch(() => ({ data: { tenant: {}, payment: {} } })),
          api.get('/menu?limit=100').catch(() => ({ data: { products: [] } })),
          api.get('/categories?limit=100').catch(() => ({ data: { categories: [] } })),
          api.get('/tables?limit=100').catch(() => ({ data: { tables: [] } })),
        ]);

        const tenantSettings = settingsRes.data?.tenant?.settings || {};
        const paymentData = settingsRes.data?.payment || {};
        const prods = productsRes.data?.products || [];
        const tbls = tablesRes.data?.tables || [];

        const restored = restoreWizardState({
          tenantSettings,
          tenantName: settingsRes.data?.tenant?.name || tenant.name || '',
          paymentData,
          products: prods,
          tables: tbls,
        });

        setCafeName(restored.cafeName);
        setPrimaryColor(restored.primaryColor);
        setAccentColor(restored.accentColor);
        setAddress(restored.address);
        if (restored.keyId) {
          setKeyId(restored.keyId);
          setSavedKeyId(restored.keyId);
        }
        setPaymentConfigured(Boolean(paymentData.configured));

        setProducts(prods);
        setCategories(categoriesRes.data?.categories || []);
        setTables(tbls);

        setCompletedSteps(restored.completedSteps);

        if (restored.savedStep) {
          const stepIdx = STEPS.findIndex((s) => s.id === restored.savedStep);
          if (stepIdx !== -1) {
            setCurrentStepIndex(stepIdx);
          }
        }
      } catch (err) {
        setError('Failed to load initial café settings.');
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, [tenant]);

  const handleNext = async () => {
    clearErrors();
    const step = STEPS[currentStepIndex].id;

    if (step === 'branding') {
      const validation = validateBranding({ cafeName });
      if (!validation.valid) {
        setFieldErrors(validation.errors);
        return;
      }

      setSaving(true);
      try {
        const payload = buildBrandingPayload({
          cafeName,
          primaryColor,
          accentColor,
          address,
          completedSteps: Array.from(completedSteps),
        });

        await api.patch('/tenant/settings', payload);
        const updatedDone = new Set([...completedSteps, 'branding']);
        setCompletedSteps(updatedDone);

        if (tenant?.setBranding) {
          tenant.setBranding({ name: cafeName.trim(), primaryColor, accentColor });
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 pb-16">
      {/* Top Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-none bg-[#047857] flex items-center justify-center text-white font-bold shadow-sm">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900">{tenant.name || 'Your Café'}</div>
              <div className="text-[11px] text-slate-500">Quick Setup Wizard</div>
            </div>
          </div>

          <button
            onClick={() => navigate('/dashboard')}
            className="text-xs text-slate-600 hover:text-slate-900 font-semibold px-3 py-1.5 rounded-none border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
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
                    canClick ? 'cursor-pointer hover:border-emerald-300' : 'cursor-default'
                  } ${
                    isCurrent
                      ? 'border-[#047857] bg-emerald-50/50 shadow-sm'
                      : isDone
                      ? 'border-emerald-300 bg-emerald-50/30'
                      : 'border-transparent text-slate-400'
                  }`}
                >
                  <div
                    className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-bold mb-1.5 transition ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                        ? 'bg-[#047857] text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {isDone ? <CheckCircle2 size={18} /> : <Icon size={16} />}
                  </div>
                  <span className={`text-xs font-semibold hidden sm:block ${isCurrent ? 'text-[#047857]' : 'text-slate-600'}`}>
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-none border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Wizard Card */}
        <div className="rounded-none border border-slate-200 bg-white p-6 sm:p-10 shadow-xl">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-400">
              <Loader2 size={32} className="animate-spin text-[#047857] mb-3" />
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
                    <h2 className="text-2xl font-bold font-display text-[#111827]">Customize Your Brand</h2>
                    <p className="text-sm text-[#64748B] mt-1">
                      Choose the visual style your customers will see when scanning table QR codes.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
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
                        className={`w-full rounded-2xl border px-4 py-3 text-sm focus:outline-none focus:ring-4 ${
                          fieldErrors.cafeName
                            ? 'border-red-400 bg-red-50/20 focus:border-red-500 focus:ring-red-500/10'
                            : 'border-[#E5E7EB] focus:border-amber-500 focus:ring-amber-500/10'
                        }`}
                      />
                      {fieldErrors.cafeName && (
                        <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1.5">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{fieldErrors.cafeName}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                        Café Address / Location
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="124 Coffee Lane, Downtown"
                        className="w-full rounded-2xl border border-[#E5E7EB] px-4 py-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-4 focus:ring-amber-500/10"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                        Primary Theme Color
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="h-11 w-16 cursor-pointer rounded-xl border border-[#E5E7EB] p-1"
                        />
                        <input
                          type="text"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="font-mono text-xs w-28 uppercase rounded-xl border border-[#E5E7EB] px-3 py-2.5"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                        Accent Theme Color
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="color"
                          value={accentColor}
                          onChange={(e) => setAccentColor(e.target.value)}
                          className="h-11 w-16 cursor-pointer rounded-xl border border-[#E5E7EB] p-1"
                        />
                        <input
                          type="text"
                          value={accentColor}
                          onChange={(e) => setAccentColor(e.target.value)}
                          className="font-mono text-xs w-28 uppercase rounded-xl border border-[#E5E7EB] px-3 py-2.5"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Mobile Customer Preview */}
                  <div className="mt-6 rounded-2xl border border-[#E5E7EB] bg-[#F8FAF9] p-4">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-3">
                      Customer Experience Preview
                    </div>
                    <div className="rounded-xl bg-white p-4 shadow-sm border border-[#E5E7EB] flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center font-bold text-white shadow-sm"
                          style={{ backgroundColor: primaryColor }}
                        >
                          ☕
                        </div>
                        <div>
                          <div className="font-bold text-sm text-[#111827]">{cafeName || 'Your Café'}</div>
                          <div className="text-xs text-[#64748B]">Scan & Order from Table</div>
                        </div>
                      </div>
                      <div
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white shadow-sm"
                        style={{ backgroundColor: primaryColor }}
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
                      <h2 className="text-2xl font-bold font-display text-[#111827]">Starter Menu Ready</h2>
                      <p className="text-sm text-[#64748B] mt-1">
                        We automatically provisioned starter categories and popular items for your café.
                      </p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 bg-amber-100 text-amber-900 rounded-full">
                      {products.length} Items Live
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    {products.map((item) => (
                      <div key={item._id} className="rounded-2xl border border-[#E5E7EB] p-4 bg-[#F8FAF9] flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xl">☕</span>
                            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                              ₹{item.price}
                            </span>
                          </div>
                          <div className="font-bold text-sm text-[#111827]">{item.name}</div>
                          <p className="text-xs text-[#64748B] mt-1 line-clamp-2">{item.description}</p>
                        </div>
                        <div className="mt-4 pt-2 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#64748B]">
                          <span>Status: Available</span>
                          <span className="text-amber-700 font-medium">Ready</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-dashed border-[#D1D5DB] p-4 text-center">
                    <p className="text-xs text-[#64748B]">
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
                      <h2 className="text-2xl font-bold font-display text-[#111827]">Floor Tables Configured</h2>
                      <p className="text-sm text-[#64748B] mt-1">
                        Each table has an HMAC-signed cryptographic QR code to prevent table spoofing.
                      </p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 bg-amber-100 text-amber-900 rounded-full">
                      {tables.length} Tables Active
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    {tables.map((t) => (
                      <div key={t._id} className="rounded-2xl border border-[#E5E7EB] p-5 bg-[#F8FAF9] text-center">
                        <div className="h-12 w-12 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center font-display font-bold text-lg text-amber-800 mb-2">
                          #{t.tableNumber}
                        </div>
                        <div className="font-bold text-sm text-[#111827]">{t.label || `Table ${t.tableNumber}`}</div>
                        <div className="text-xs text-[#64748B] mt-0.5">{t.seats || 4} Seats Capacity</div>
                        <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                          <CheckCircle2 size={13} /> QR Verified
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 flex items-start gap-3">
                    <Sparkles size={18} className="shrink-0 mt-0.5 text-amber-700" />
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
                    <h2 className="text-2xl font-bold font-display text-[#111827]">Online Payments Setup (Optional)</h2>
                    <p className="text-sm text-[#64748B] mt-1">
                      Connect your Razorpay account so diners can pay instantly via UPI, Cards, or NetBanking right from their table.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-900">
                    💡 <strong>Optional Step:</strong> You can leave these fields blank to accept cash/counter orders right away, or enter your Razorpay API keys for online payments.
                  </div>

                  <div className="space-y-4 pt-2">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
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
                        className={`w-full rounded-2xl border px-4 py-3 text-sm font-mono focus:outline-none focus:ring-4 ${
                          fieldErrors.keyId
                            ? 'border-red-400 bg-red-50/20 focus:border-red-500 focus:ring-red-500/10'
                            : 'border-[#E5E7EB] focus:border-amber-500 focus:ring-amber-500/10'
                        }`}
                      />
                      {fieldErrors.keyId && (
                        <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1.5">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{fieldErrors.keyId}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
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
                        className={`w-full rounded-2xl border px-4 py-3 text-sm font-mono focus:outline-none focus:ring-4 ${
                          fieldErrors.keySecret
                            ? 'border-red-400 bg-red-50/20 focus:border-red-500 focus:ring-red-500/10'
                            : 'border-[#E5E7EB] focus:border-amber-500 focus:ring-amber-500/10'
                        }`}
                      />
                      {fieldErrors.keySecret && (
                        <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1.5">
                          <AlertCircle size={14} className="shrink-0" />
                          <span>{fieldErrors.keySecret}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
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
                        className={`w-full rounded-2xl border px-4 py-3 text-sm font-mono focus:outline-none focus:ring-4 ${
                          fieldErrors.webhookSecret
                            ? 'border-red-400 bg-red-50/20 focus:border-red-500 focus:ring-red-500/10'
                            : 'border-[#E5E7EB] focus:border-amber-500 focus:ring-amber-500/10'
                        }`}
                      />
                      {fieldErrors.webhookSecret && (
                        <p className="mt-1.5 text-xs text-red-600 font-medium flex items-center gap-1.5">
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
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                      <CheckCircle2 size={32} />
                    </div>
                    <h2 className="text-3xl font-extrabold font-display text-[#111827]">Your Café is Live!</h2>
                    <p className="text-sm text-[#64748B] max-w-md mx-auto mt-1">
                      Here is your Table 1 QR code. Customers can scan this code to browse your menu and place orders.
                    </p>
                  </div>

                  {firstTable ? (
                    <div className="max-w-xs mx-auto rounded-3xl border-2 border-stone-900 p-6 bg-white shadow-2xl">
                      <div className="font-display font-black text-xl tracking-tight text-[#111827] uppercase">
                        {tenant.name || 'Café'}
                      </div>
                      <div className="text-xs font-semibold text-[#64748B] mt-0.5">
                        {firstTable.label || 'Table 1'}
                      </div>

                      <div className="my-4 p-2 border border-[#F1F5F9] rounded-2xl bg-white flex justify-center">
                        {firstTable.qrCode ? (
                          <img
                            src={firstTable.qrCode}
                            alt="Table 1 QR Code"
                            className="w-48 h-48 object-contain"
                          />
                        ) : (
                          <div className="w-48 h-48 flex items-center justify-center text-[#94A3B8]">
                            QR Loading...
                          </div>
                        )}
                      </div>

                      <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 py-1.5 rounded-full border border-emerald-200">
                        Scan to View Menu & Order
                      </div>

                      <div className="mt-4 flex flex-col gap-2">
                        {firstTable.qrCode && (
                          <a
                            href={firstTable.qrCode}
                            download={`${tenant.slug || 'cafe'}-table-1-qr.png`}
                            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#047857] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#065F46] transition shadow-xs"
                          >
                            <Download size={14} /> Download QR (.png)
                          </a>
                        )}

                        {firstTable.qrUrl && (
                          <a
                            href={firstTable.qrUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 text-xs text-emerald-700 hover:text-emerald-900 font-semibold py-1"
                          >
                            Open Customer Menu <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-slate-400">Generating QR code...</div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          )}

          {/* Navigation Controls */}
          <div className="mt-10 pt-6 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentStepIndex === 0 || saving}
              className="inline-flex items-center gap-2 rounded-none border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <ArrowLeft size={16} /> Back
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-md bg-[#047857] hover:bg-[#065F46] active:bg-[#0c2a20] px-6 py-2.5 text-xs font-bold text-white shadow-md disabled:opacity-60 transition cursor-pointer"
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
