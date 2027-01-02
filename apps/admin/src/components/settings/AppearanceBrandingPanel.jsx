import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  Loader2,
  MapPin,
  Moon,
  Palette,
  Pipette,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  BranchSelector,
  CAFE_THEME_LIST,
  CUSTOM_THEME_ID,
  CafeBranding,
  generateThemeScaleFromHex,
  getThemeTokens,
  isValidHex,
  normalizeHex,
  resolveThemeId,
} from '@cafe/shared';
import api from '../../services/api';
import { useTenant } from '../../context/TenantContext';
import CafeLogoManager from './CafeLogoManager';

const DEFAULT_PRIMARY_HEX = getThemeTokens('emerald', 'light').palette.primary;

const buildFormFromBranding = (b = {}, t = {}) => {
  const theme = resolveThemeId(b.theme || t.theme || 'emerald');
  const appearance = (b.appearance || t.appearance) === 'dark' ? 'dark' : 'light';
  const presetPalette = getThemeTokens(theme, appearance).palette;
  const rawPrimary = normalizeHex(b.primaryColor || t.primaryColor || '', '');
  const useCustomPrimary =
    theme === CUSTOM_THEME_ID ||
    b.useCustomPrimary === true ||
    Boolean(
      rawPrimary &&
        b.useCustomPrimary !== false &&
        theme !== CUSTOM_THEME_ID &&
        rawPrimary !== normalizeHex(presetPalette.primary, '')
    );

  return {
    cafeDisplayName: b.cafeDisplayName || t.name || '',
    logo: b.logo ?? t.logoUrl ?? '',
    logoConfig: b.logoConfig || null,
    logoSettings: b.logoSettings || null,
    tagline: b.tagline ?? t.tagline ?? '',
    theme,
    appearance,
    primaryColor: useCustomPrimary && rawPrimary ? rawPrimary : presetPalette.primary,
    useCustomPrimary,
  };
};

export default function AppearanceBrandingPanel({ onSaved, onDirtyChange, onSavingChange }) {
  const tenant = useTenant();

  const initialForm = buildFormFromBranding(tenant?.savedBranding || tenant?.branding, tenant);

  const [branches, setBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [branchNameInput, setBranchNameInput] = useState('');
  const [savedBranchName, setSavedBranchName] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState(initialForm);
  const [form, setForm] = useState(initialForm);
  const [customHexInput, setCustomHexInput] = useState(initialForm.primaryColor || DEFAULT_PRIMARY_HEX);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Sync saved branding & branches on mount, and restore saved theme on unmount if user leaves without saving
  useEffect(() => {
    let active = true;
    api
      .get('/cafes/current/branding')
      .then(({ data }) => {
        if (!active) return;
        const b = data?.branding || {};
        const t = data?.tenant || {};
        const branchList = Array.isArray(data?.branches) ? data.branches : [];
        setBranches(branchList);

        const defaultBranch =
          branchList.find((br) => br.isMain) || branchList[0] || null;
        if (defaultBranch) {
          setSelectedBranchId(String(defaultBranch._id));
          setBranchNameInput(defaultBranch.name || '');
          setSavedBranchName(defaultBranch.name || '');
        }

        const hydrated = buildFormFromBranding(b, t);
        setForm(hydrated);
        setSavedSnapshot(hydrated);
        setCustomHexInput(hydrated.primaryColor || DEFAULT_PRIMARY_HEX);
      })
      .catch(() => {
        toast.error('Unable to fetch café branding details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      tenant.clearBrandingPreview?.();
    };
  }, []);

  const handleBranchSwitch = (branchId) => {
    setSelectedBranchId(branchId);
    const matched = branches.find((b) => String(b._id) === String(branchId));
    const nextName = matched?.name || '';
    setBranchNameInput(nextName);
    setSavedBranchName(nextName);
  };

  const applyLivePreview = (patch) => {
    setForm((prev) => {
      const next = { ...prev, ...patch };
      const palette = getThemeTokens(next.theme, next.appearance).palette;
      const effectivePrimary = next.useCustomPrimary || next.theme === CUSTOM_THEME_ID
        ? normalizeHex(next.primaryColor, palette.primary)
        : palette.primary;

      tenant.setBrandingPreview?.({
        cafeDisplayName: next.cafeDisplayName,
        logo: next.logo,
        ...(next.logoConfig ? { logoConfig: next.logoConfig } : {}),
        ...(next.logoSettings ? { logoSettings: next.logoSettings } : {}),
        tagline: next.tagline,
        theme: next.theme,
        appearance: next.appearance,
        primaryColor: effectivePrimary,
        useCustomPrimary: Boolean(next.useCustomPrimary || next.theme === CUSTOM_THEME_ID),
      });
      return next;
    });
  };

  const handleSelectPreset = (themeItem) => {
    const palette = themeItem[form.appearance === 'dark' ? 'dark' : 'light'];
    setCustomHexInput(palette.primary);
    applyLivePreview({
      theme: themeItem.id,
      primaryColor: palette.primary,
      useCustomPrimary: false,
    });
  };

  const handleCustomHexChange = (rawValue) => {
    setCustomHexInput(rawValue);
    if (isValidHex(rawValue)) {
      const normalized = normalizeHex(rawValue, DEFAULT_PRIMARY_HEX);
      applyLivePreview({
        theme: CUSTOM_THEME_ID,
        primaryColor: normalized,
        useCustomPrimary: true,
      });
    }
  };

  const handleActivateCustomTheme = () => {
    const normalized = isValidHex(customHexInput)
      ? normalizeHex(customHexInput, DEFAULT_PRIMARY_HEX)
      : normalizeHex(form.primaryColor, DEFAULT_PRIMARY_HEX);
    setCustomHexInput(normalized);
    applyLivePreview({
      theme: CUSTOM_THEME_ID,
      primaryColor: normalized,
      useCustomPrimary: true,
    });
  };

  const handleAppearanceChange = (mode) => {
    if (form.theme === CUSTOM_THEME_ID || form.useCustomPrimary) {
      applyLivePreview({
        appearance: mode,
        useCustomPrimary: true,
      });
      return;
    }
    const palette = getThemeTokens(form.theme, mode).palette;
    setCustomHexInput(palette.primary);
    applyLivePreview({
      appearance: mode,
      primaryColor: palette.primary,
      useCustomPrimary: false,
    });
  };

  const handleRestoreDefault = () => {
    const defaultPalette = getThemeTokens('emerald', 'light').palette;
    setCustomHexInput(defaultPalette.primary);
    applyLivePreview({
      theme: 'emerald',
      appearance: 'light',
      primaryColor: defaultPalette.primary,
      useCustomPrimary: false,
    });
    toast('Previewing default Emerald Green theme. Click Save Changes to apply.', {
      icon: '🎨',
    });
  };

  const handleDiscardPreview = () => {
    const reverted = { ...savedSnapshot };
    setForm(reverted);
    setCustomHexInput(reverted.primaryColor || DEFAULT_PRIMARY_HEX);
    setBranchNameInput(savedBranchName);
    tenant.clearBrandingPreview?.();
    toast.success('Reverted unsaved appearance preview.');
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    if (!form.cafeDisplayName.trim()) {
      toast.error('Café name is required.');
      return;
    }

    if (form.theme === CUSTOM_THEME_ID && !isValidHex(customHexInput)) {
      toast.error('Please enter a valid 6-digit HEX color (e.g. #0F766E).');
      return;
    }

    setSaving(true);
    onSavingChange?.(true);
    try {
      const isCustom = form.theme === CUSTOM_THEME_ID || form.useCustomPrimary;
      const basePalette = getThemeTokens(form.theme, form.appearance).palette;
      const effectivePrimary = isCustom
        ? normalizeHex(form.primaryColor, basePalette.primary)
        : basePalette.primary;
      const customScale = isCustom
        ? generateThemeScaleFromHex(effectivePrimary, form.appearance)
        : null;

      const payload = {
        cafeDisplayName: form.cafeDisplayName.trim(),
        ...(form.logo !== savedSnapshot.logo ? { logo: form.logo || '' } : {}),
        tagline: form.tagline.trim(),
        theme: form.theme,
        appearance: form.appearance,
        appearanceMode: form.appearance,
        primaryColor: effectivePrimary,
        useCustomPrimary: isCustom,
        secondaryColor: customScale ? customScale.secondary : basePalette.secondary,
        backgroundColor: basePalette.background,
        accentColor: customScale ? customScale.accent : basePalette.accent,
        ...(selectedBranchId && branchNameInput.trim()
          ? { branchId: selectedBranchId, branchName: branchNameInput.trim() }
          : {}),
      };

      const { data } = await api.patch('/cafe/settings/appearance', payload);
      if (data?.tenant) {
        tenant.commitTenantBranding?.(data.tenant, { broadcast: true });
      } else if (data?.branding) {
        tenant.commitTenantBranding?.({ branding: data.branding }, { broadcast: true });
      }

      const savedBranding = data?.branding || data?.tenant?.branding || payload;
      const nextSavedForm = buildFormFromBranding(savedBranding, data?.tenant || {});
      setForm(nextSavedForm);
      setSavedSnapshot(nextSavedForm);
      setCustomHexInput(nextSavedForm.primaryColor || DEFAULT_PRIMARY_HEX);

      if (selectedBranchId && branchNameInput.trim()) {
        const cleanBranch = branchNameInput.trim();
        setBranches((prev) =>
          prev.map((b) =>
            String(b._id) === String(selectedBranchId)
              ? { ...b, name: cleanBranch }
              : b
          )
        );
        setBranchNameInput(cleanBranch);
        setSavedBranchName(cleanBranch);
      }

      toast.success('Appearance saved successfully.');
      onDirtyChange?.(false);
      onSaved?.(data);
    } catch (err) {
      const errMsg = err?.response?.data?.error;
      const message = typeof errMsg === 'string'
        ? errMsg
        : (errMsg?.message || 'Unable to save appearance settings. Please try again.');
      toast.error(message);
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  };

  const handleSavedLogoSync = (data) => {
    const b = data?.branding || data?.tenant?.branding || {};
    const nextLogo = b.logo !== undefined ? b.logo : form.logo;
    const nextName = b.cafeDisplayName || form.cafeDisplayName;
    const nextLogoConfig = b.logoConfig || form.logoConfig;
    const nextLogoSettings = b.logoSettings || form.logoSettings;
    setForm((prev) => ({
      ...prev,
      logo: nextLogo,
      logoConfig: nextLogoConfig,
      logoSettings: nextLogoSettings,
      cafeDisplayName: nextName,
    }));
    setSavedSnapshot((prev) => ({
      ...prev,
      logo: nextLogo,
      logoConfig: nextLogoConfig,
      logoSettings: nextLogoSettings,
      cafeDisplayName: nextName,
    }));
    onSaved?.(data);
  };

  const activeBranchObj = branches.find((b) => String(b._id) === String(selectedBranchId));
  const isCustomSelected = form.theme === CUSTOM_THEME_ID;
  const isCustomHexValid = isValidHex(customHexInput);
  const previewCustomHex = isCustomHexValid
    ? normalizeHex(customHexInput, DEFAULT_PRIMARY_HEX)
    : normalizeHex(form.primaryColor, DEFAULT_PRIMARY_HEX);
  const customScale = generateThemeScaleFromHex(previewCustomHex, form.appearance);
  const customBasePalette = getThemeTokens(CUSTOM_THEME_ID, form.appearance).palette;

  const hasUnsavedChanges =
    tenant.isPreviewing ||
    form.theme !== savedSnapshot.theme ||
    form.appearance !== savedSnapshot.appearance ||
    form.useCustomPrimary !== savedSnapshot.useCustomPrimary ||
    normalizeHex(form.primaryColor, '') !== normalizeHex(savedSnapshot.primaryColor, '') ||
    form.cafeDisplayName !== savedSnapshot.cafeDisplayName ||
    form.tagline !== savedSnapshot.tagline ||
    form.logo !== savedSnapshot.logo ||
    branchNameInput !== savedBranchName;

  useEffect(() => {
    onDirtyChange?.(Boolean(hasUnsavedChanges));
  }, [hasUnsavedChanges, onDirtyChange]);

  if (loading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-3xl border border-theme-border bg-theme-surface">
        <Loader2 className="h-7 w-7 animate-spin text-theme-primary" />
      </div>
    );
  }

  return (
    <form id="appearance-branding-form" onSubmit={handleSave} className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-theme-text-primary">
            Appearance &amp; Branding
          </h2>
          <p className="mt-1 text-xs font-medium text-theme-text-secondary sm:text-sm">
            Customize your café identity and application appearance across all connected terminals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleDiscardPreview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-bold text-theme-text-secondary transition hover:border-theme-border-strong hover:text-theme-text-primary cursor-pointer"
            >
              <X size={14} />
              Discard Preview
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-theme-primary px-5 py-2.5 text-xs font-bold text-theme-primary-foreground shadow-sm transition hover:bg-theme-primary-hover disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Preview Mode Notice */}
      {tenant.isPreviewing && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-theme-warning-border bg-theme-warning-bg px-4 py-3 text-xs font-semibold text-theme-warning-text"
        >
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-theme-warning shrink-0" />
            <span>
              Live Preview active — changes apply locally in Admin until you click <strong>Save Changes</strong> to push to POS, KDS, and Customer panels.
            </span>
          </div>
        </div>
      )}

      {/* A. Café Branding & Branch Context */}
      <section className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-3 border-b border-theme-divider pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-extrabold text-theme-text-primary">
              A. Café Branding
            </h3>
            <p className="text-xs text-theme-text-secondary">
              Identity shown on Admin, POS, KDS, and Customer QR ordering screens.
            </p>
          </div>

          <div className="rounded-2xl border border-theme-border bg-theme-background px-3.5 py-2">
            <CafeBranding
              tenant={{
                name: form.cafeDisplayName || 'Café',
                logoUrl: form.logoConfig?.type === 'builtin' ? '' : (form.logo || ''),
                tagline: form.tagline,
                branding: {
                  ...tenant.branding,
                  ...form,
                  logoConfig: form.logoConfig || tenant.branding?.logoConfig,
                  logoSettings: form.logoSettings || tenant.branding?.logoSettings,
                },
              }}
              branchName={branchNameInput || activeBranchObj?.name || 'Main Branch'}
              branchCode={activeBranchObj?.code || ''}
              size={34}
              nameClassName="text-xs text-theme-text-primary"
              metaClassName="text-theme-text-secondary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-theme-text-primary">
              Café Name *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={form.cafeDisplayName}
              onChange={(e) => applyLivePreview({ cafeDisplayName: e.target.value })}
              placeholder="Enter café name"
              className="h-10 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3.5 text-sm font-medium text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none focus:ring-2 focus:ring-[var(--theme-focus-ring)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-theme-text-primary">
              Café Tagline
            </label>
            <input
              type="text"
              maxLength={200}
              value={form.tagline}
              onChange={(e) => applyLivePreview({ tagline: e.target.value })}
              placeholder="e.g. Your Perfect Coffee Moment"
              className="h-10 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3.5 text-sm font-medium text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none focus:ring-2 focus:ring-[var(--theme-focus-ring)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {branches.length > 0 && (
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-theme-text-primary">
                  <MapPin size={12} className="text-theme-primary-text" />
                  Active Branch
                </label>
                <BranchSelector
                  branches={branches}
                  value={selectedBranchId}
                  onChange={handleBranchSwitch}
                  className="w-full h-10"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold text-theme-text-primary">
                Branch Name {activeBranchObj?.code ? `(${activeBranchObj.code})` : ''}
              </label>
              <input
                type="text"
                maxLength={100}
                value={branchNameInput}
                onChange={(e) => setBranchNameInput(e.target.value)}
                placeholder="Main Branch"
                className="h-10 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3.5 text-sm font-medium text-theme-input-text placeholder:text-theme-input-placeholder focus:border-theme-primary focus:outline-none focus:ring-2 focus:ring-[var(--theme-focus-ring)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Café Logo Management & Built-in Library */}
      <CafeLogoManager
        tenant={tenant}
        savedBranding={tenant.savedBranding || tenant.branding}
        cafeDisplayName={form.cafeDisplayName}
        themeId={form.theme}
        appearance={form.appearance}
        primaryColor={form.primaryColor}
        useCustomPrimary={form.useCustomPrimary}
        onDraftChange={(patch) => applyLivePreview(patch)}
        onCommitted={handleSavedLogoSync}
      />

      {/* B. Theme Selection (12 Curated Palettes + Custom HEX Color) */}
      <section className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-theme-text-primary">
              <Palette size={17} className="text-theme-primary-text" />
              B. Theme Selection
            </h3>
            <p className="text-xs text-theme-text-secondary">
              Choose from 12 curated color palettes or enter any custom brand HEX color with live preview.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestoreDefault}
            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-background px-3 py-1.5 text-xs font-bold text-theme-text-primary transition hover:border-theme-primary cursor-pointer"
          >
            <RotateCcw size={13} />
            Restore Default Theme
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CAFE_THEME_LIST.map((themeItem) => {
            const p = themeItem[form.appearance === 'dark' ? 'dark' : 'light'];
            const isSelected = !isCustomSelected && form.theme === themeItem.id;

            return (
              <div
                key={themeItem.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 ${
                  isSelected
                    ? 'border-theme-primary ring-2 ring-[var(--theme-focus-ring)] bg-theme-surface shadow-md'
                    : 'border-theme-border bg-theme-surface hover:border-theme-border-strong hover:shadow-sm'
                }`}
              >
                <div className="space-y-3">
                  {/* Title & Selected Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-extrabold text-theme-text-primary">
                        {themeItem.name}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-theme-text-secondary leading-snug">
                        {themeItem.description}
                      </p>
                    </div>
                    {isSelected && (
                      <span
                        style={{ backgroundColor: p.primary, color: p.primaryForeground }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      >
                        <Check size={11} />
                        Active
                      </span>
                    )}
                  </div>

                  {/* Mini Live UI Preview */}
                  <div
                    style={{ backgroundColor: p.background, borderColor: p.border }}
                    className="overflow-hidden rounded-xl border p-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        style={{ backgroundColor: p.sidebarBg }}
                        className="h-14 w-9 shrink-0 rounded-lg p-1.5 flex flex-col justify-between"
                      >
                        <span
                          style={{ backgroundColor: p.accent }}
                          className="h-2.5 w-2.5 rounded-full"
                        />
                        <div className="space-y-1">
                          <span
                            style={{ backgroundColor: p.sidebarActiveBg }}
                            className="block h-1.5 w-full rounded"
                          />
                          <span className="block h-1.5 w-4/5 rounded bg-white/30" />
                        </div>
                      </div>

                      <div
                        style={{ backgroundColor: p.surface, borderColor: p.border }}
                        className="flex-1 rounded-lg border p-2 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            style={{ color: p.textPrimary }}
                            className="text-[11px] font-extrabold truncate"
                          >
                            {form.cafeDisplayName || themeItem.name}
                          </span>
                          <span
                            style={{ backgroundColor: p.accent, color: p.accentForeground }}
                            className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                          >
                            POS
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            style={{ backgroundColor: p.primary, color: p.primaryForeground }}
                            className="rounded-md px-2 py-0.5 text-[9px] font-bold"
                          >
                            Primary
                          </span>
                          <span
                            style={{ backgroundColor: p.secondary, color: p.secondaryForeground }}
                            className="rounded-md px-2 py-0.5 text-[9px] font-bold"
                          >
                            Secondary
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 Color Swatches */}
                  <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                    {[
                      { label: 'Primary', hex: p.primary },
                      { label: 'Secondary', hex: p.secondary },
                      { label: 'Subtle', hex: p.softBg },
                      { label: 'Accent', hex: p.accent },
                    ].map((swatch) => (
                      <div key={swatch.label} className="rounded-lg border border-theme-border p-1.5 text-center">
                        <span
                          className="mx-auto block h-4 w-full rounded border border-black/10"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="mt-1 block font-bold text-theme-text-primary">{swatch.label}</span>
                        <span className="block font-mono text-[9px] text-theme-text-secondary truncate">
                          {String(swatch.hex).startsWith('#') ? swatch.hex : 'TINT'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPreset(themeItem)}
                  style={
                    isSelected
                      ? { backgroundColor: p.primary, color: p.primaryForeground }
                      : undefined
                  }
                  className={`mt-4 w-full rounded-xl py-2 text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'shadow-xs'
                      : 'border border-theme-border bg-theme-background text-theme-text-primary hover:border-theme-primary'
                  }`}
                >
                  {isSelected ? 'Selected Theme' : 'Select Theme'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Custom HEX Brand Color Card */}
        <div
          className={`rounded-2xl border p-5 transition-all duration-200 ${
            isCustomSelected
              ? 'border-theme-primary ring-2 ring-[var(--theme-focus-ring)] bg-theme-surface shadow-md'
              : 'border-theme-border bg-theme-background hover:border-theme-border-strong'
          }`}
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 max-w-md">
              <div className="flex items-center gap-2">
                <span
                  style={{
                    backgroundColor: customScale.primary,
                    color: customScale.primaryForeground,
                  }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-xs"
                >
                  <Pipette size={15} />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-display text-sm font-extrabold text-theme-text-primary">
                      Custom Brand Color (HEX)
                    </h4>
                    {isCustomSelected && (
                      <span
                        style={{
                          backgroundColor: customScale.primary,
                          color: customScale.primaryForeground,
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      >
                        <Check size={11} />
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-theme-text-secondary">
                    Pick any brand HEX color. Coordinated secondary, subtle, accent, and WCAG AA foreground tones are generated automatically.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="flex items-center gap-2 rounded-xl border border-theme-input-border bg-theme-input-bg px-2.5 py-1.5">
                  <input
                    type="color"
                    aria-label="Pick custom brand color"
                    value={previewCustomHex}
                    onChange={(e) => handleCustomHexChange(e.target.value)}
                    className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    aria-label="Custom brand HEX value"
                    maxLength={7}
                    value={customHexInput}
                    onChange={(e) => handleCustomHexChange(e.target.value)}
                    placeholder="#0F766E"
                    className="w-24 bg-transparent font-mono text-xs font-bold uppercase text-theme-input-text focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleActivateCustomTheme}
                  style={
                    isCustomSelected
                      ? {
                          backgroundColor: customScale.primary,
                          color: customScale.primaryForeground,
                        }
                      : undefined
                  }
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    isCustomSelected
                      ? 'shadow-xs'
                      : 'border border-theme-border bg-theme-surface text-theme-text-primary hover:border-theme-primary'
                  }`}
                >
                  {isCustomSelected ? 'Custom Color Active' : 'Use Custom Color'}
                </button>
              </div>

              {!isCustomHexValid && (
                <p className="text-[11px] font-semibold text-theme-danger-text">
                  Enter a valid 3- or 6-digit hex color (e.g. #0F766E).
                </p>
              )}
            </div>

            {/* Coordinated Live Custom Swatches & Mini Preview */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:w-[460px]">
              <div
                style={{
                  backgroundColor: customBasePalette.background,
                  borderColor: customBasePalette.border,
                }}
                className="flex-1 rounded-xl border p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    style={{ color: customBasePalette.textPrimary }}
                    className="text-[11px] font-extrabold truncate"
                  >
                    {form.cafeDisplayName || 'Custom Preview'}
                  </span>
                  <span
                    style={{
                      backgroundColor: customScale.accent,
                      color: customScale.accentForeground,
                    }}
                    className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                  >
                    Live
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    style={{
                      backgroundColor: customScale.primary,
                      color: customScale.primaryForeground,
                    }}
                    className="rounded-md px-2 py-0.5 text-[9px] font-bold"
                  >
                    Primary
                  </span>
                  <span
                    style={{
                      backgroundColor: customScale.secondary,
                      color: customScale.secondaryForeground,
                    }}
                    className="rounded-md px-2 py-0.5 text-[9px] font-bold"
                  >
                    Secondary
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-[10px] sm:w-64">
                {[
                  { label: 'Primary', hex: customScale.primary },
                  { label: 'Secondary', hex: customScale.secondary },
                  { label: 'Subtle', hex: customScale.softBg },
                  { label: 'Accent', hex: customScale.accent },
                ].map((swatch) => (
                  <div
                    key={swatch.label}
                    className="rounded-lg border border-theme-border bg-theme-surface p-1.5 text-center"
                  >
                    <span
                      className="mx-auto block h-4 w-full rounded border border-black/10"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="mt-1 block font-bold text-theme-text-primary">{swatch.label}</span>
                    <span className="block font-mono text-[9px] text-theme-text-secondary truncate">
                      {String(swatch.hex).startsWith('#') ? swatch.hex : 'TINT'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. Appearance Settings */}
      <section className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-4">
        <div>
          <h3 className="font-display text-base font-extrabold text-theme-text-primary">
            C. Appearance Mode
          </h3>
          <p className="text-xs text-theme-text-secondary">
            Choose Light or Dark surface contrast for the selected theme palette.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-xl">
          {[
            {
              id: 'light',
              label: 'Light Appearance',
              desc: 'Bright clean surfaces for high-daylight counters.',
              icon: Sun,
            },
            {
              id: 'dark',
              label: 'Dark Appearance',
              desc: 'Low-glare evening surfaces tailored for kitchen & lounge.',
              icon: Moon,
            },
          ].map((mode) => {
            const Icon = mode.icon;
            const active = form.appearance === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleAppearanceChange(mode.id)}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  active
                    ? 'border-theme-primary bg-theme-primary-subtle ring-1 ring-[var(--theme-focus-ring)]'
                    : 'border-theme-border bg-theme-surface hover:border-theme-primary'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    active
                      ? 'bg-theme-primary text-theme-primary-foreground'
                      : 'bg-theme-background text-theme-text-primary'
                  }`}
                >
                  <Icon size={17} />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-theme-text-primary">
                    {mode.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-theme-text-secondary">
                    {mode.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </form>
  );
}
