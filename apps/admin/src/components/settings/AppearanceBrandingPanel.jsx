import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  Loader2,
  MapPin,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  BranchSelector,
  CAFE_THEME_LIST,
  CafeBranding,
  getThemeTokens,
} from '@cafe/shared';
import api from '../../services/api';
import { useTenant } from '../../context/TenantContext';
import CafeLogoManager from './CafeLogoManager';

export default function AppearanceBrandingPanel({ onSaved, onDirtyChange, onSavingChange }) {
  const tenant = useTenant();

  const [branches, setBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [branchNameInput, setBranchNameInput] = useState('');
  const [form, setForm] = useState({
    cafeDisplayName: tenant?.branding?.cafeDisplayName || tenant?.name || '',
    logo: tenant?.branding?.logo || tenant?.logoUrl || '',
    tagline: tenant?.branding?.tagline || tenant?.tagline || '',
    theme: tenant?.branding?.theme || 'emerald',
    appearance: tenant?.branding?.appearance || 'light',
  });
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
        }

        setForm({
          cafeDisplayName: b.cafeDisplayName || t.name || '',
          logo: b.logo || t.logoUrl || '',
          tagline: b.tagline || t.tagline || '',
          theme: b.theme || 'emerald',
          appearance: b.appearance || 'light',
        });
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
    setBranchNameInput(matched?.name || '');
  };

  const applyLivePreview = (patch) => {
    setForm((prev) => {
      const next = { ...prev, ...patch };
      const palette = getThemeTokens(next.theme, next.appearance).palette;
      tenant.setBrandingPreview?.({
        cafeDisplayName: next.cafeDisplayName,
        logo: next.logo,
        tagline: next.tagline,
        theme: next.theme,
        appearance: next.appearance,
        primaryColor: palette.primary,
      });
      return next;
    });
  };

  const handleRestoreDefault = () => {
    applyLivePreview({
      theme: 'emerald',
      appearance: 'light',
    });
    toast('Previewing default Emerald Green theme. Click Save Changes to apply.', {
      icon: '🎨',
    });
  };

  const handleDiscardPreview = () => {
    const saved = tenant.savedBranding || tenant.branding || {};
    setForm((prev) => ({
      ...prev,
      cafeDisplayName: saved.cafeDisplayName || tenant.name || prev.cafeDisplayName,
      logo: saved.logo ?? prev.logo,
      tagline: saved.tagline ?? prev.tagline,
      theme: saved.theme || 'emerald',
      appearance: saved.appearance || 'light',
    }));
    tenant.clearBrandingPreview?.();
    toast.success('Reverted unsaved appearance preview.');
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    if (!form.cafeDisplayName.trim()) {
      toast.error('Café name is required.');
      return;
    }

    setSaving(true);
    onSavingChange?.(true);
    try {
      const palette = getThemeTokens(form.theme, form.appearance).palette;
      const payload = {
        cafeDisplayName: form.cafeDisplayName.trim(),
        logo: form.logo || '',
        tagline: form.tagline.trim(),
        theme: form.theme,
        appearance: form.appearance,
        appearanceMode: form.appearance,
        primaryColor: palette.primary,
        secondaryColor: palette.secondary,
        backgroundColor: palette.background,
        accentColor: palette.accent,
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

      if (selectedBranchId && branchNameInput.trim()) {
        setBranches((prev) =>
          prev.map((b) =>
            String(b._id) === String(selectedBranchId)
              ? { ...b, name: branchNameInput.trim() }
              : b
          )
        );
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
    setForm((prev) => ({
      ...prev,
      logo: b.logo ?? prev.logo,
      cafeDisplayName: b.cafeDisplayName || prev.cafeDisplayName,
    }));
    onSaved?.(data);
  };

  const activeBranchObj = branches.find((b) => String(b._id) === String(selectedBranchId));
  const savedTheme = tenant.savedBranding?.theme || 'emerald';
  const savedAppearance = tenant.savedBranding?.appearance || 'light';
  const hasUnsavedChanges =
    tenant.isPreviewing ||
    form.theme !== savedTheme ||
    form.appearance !== savedAppearance ||
    form.cafeDisplayName !== (tenant.savedBranding?.cafeDisplayName || tenant.name);

  useEffect(() => {
    onDirtyChange?.(Boolean(hasUnsavedChanges));
  }, [hasUnsavedChanges, onDirtyChange]);

  if (loading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--primary)]" />
      </div>
    );
  }

  return (
    <form id="appearance-branding-form" onSubmit={handleSave} className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Appearance &amp; Branding
          </h2>
          <p className="mt-1 text-xs font-medium text-[var(--text-secondary)] sm:text-sm">
            Customize your café identity and application appearance across all connected terminals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleDiscardPreview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X size={14} />
              Discard Preview
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950"
        >
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-amber-600 shrink-0" />
            <span>
              Live Preview active — changes apply locally in Admin until you click <strong>Save Changes</strong> to push to POS, KDS, and Customer panels.
            </span>
          </div>
        </div>
      )}

      {/* A. Café Branding & Branch Context */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              A. Café Branding
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Identity shown on Admin, POS, KDS, and Customer QR ordering screens.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2">
            <CafeBranding
              tenant={{
                name: form.cafeDisplayName || 'Café',
                logoUrl: tenant.logoUrl || form.logo,
                tagline: form.tagline,
                branding: { ...tenant.branding, ...form },
              }}
              branchName={branchNameInput || activeBranchObj?.name || 'Main Branch'}
              branchCode={activeBranchObj?.code || ''}
              size={34}
              nameClassName="text-xs text-[var(--text-primary)]"
              metaClassName="text-[var(--text-secondary)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
              Café Name *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={form.cafeDisplayName}
              onChange={(e) => applyLivePreview({ cafeDisplayName: e.target.value })}
              placeholder="Enter café name"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
              Café Tagline
            </label>
            <input
              type="text"
              maxLength={200}
              value={form.tagline}
              onChange={(e) => applyLivePreview({ tagline: e.target.value })}
              placeholder="e.g. Your Perfect Coffee Moment"
              className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {branches.length > 0 && (
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                  <MapPin size={12} className="text-[var(--primary)]" />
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
              <label className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                Branch Name {activeBranchObj?.code ? `(${activeBranchObj.code})` : ''}
              </label>
              <input
                type="text"
                maxLength={100}
                value={branchNameInput}
                onChange={(e) => setBranchNameInput(e.target.value)}
                placeholder="Main Branch"
                className="h-10 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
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
        onDraftChange={(patch) => applyLivePreview(patch)}
        onCommitted={handleSavedLogoSync}
      />

      {/* B. Theme Selection (Six Professional Palettes) */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base font-extrabold text-[var(--text-primary)]">
              <Palette size={17} className="text-[var(--primary)]" />
              B. Theme Selection
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Preview any of the six curated theme palettes before saving.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestoreDefault}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--primary)] cursor-pointer"
          >
            <RotateCcw size={13} />
            Restore Default Theme
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CAFE_THEME_LIST.map((themeItem) => {
            const p = themeItem[form.appearance === 'dark' ? 'dark' : 'light'];
            const isSelected = form.theme === themeItem.id;

            return (
              <div
                key={themeItem.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 ${
                  isSelected
                    ? 'border-[var(--primary)] ring-2 ring-[var(--focus-ring)] bg-[var(--surface)] shadow-md'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:shadow-sm'
                }`}
              >
                <div className="space-y-3">
                  {/* Title & Selected Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                        {themeItem.name}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] leading-snug">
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
                      { label: 'Bg', hex: p.background },
                      { label: 'Accent', hex: p.accent },
                    ].map((swatch) => (
                      <div key={swatch.label} className="rounded-lg border border-[var(--border)] p-1.5 text-center">
                        <span
                          className="mx-auto block h-4 w-full rounded border border-black/10"
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span className="mt-1 block font-bold text-[var(--text-primary)]">{swatch.label}</span>
                        <span className="block font-mono text-[9px] text-[var(--text-secondary)]">
                          {swatch.hex}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => applyLivePreview({ theme: themeItem.id })}
                  style={
                    isSelected
                      ? { backgroundColor: p.primary, color: p.primaryForeground }
                      : undefined
                  }
                  className={`mt-4 w-full rounded-xl py-2 text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'shadow-xs'
                      : 'border border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)] hover:border-[var(--primary)]'
                  }`}
                >
                  {isSelected ? 'Selected Theme' : 'Select Theme'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* C. Appearance Settings */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs space-y-4">
        <div>
          <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">
            C. Appearance Mode
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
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
                onClick={() => applyLivePreview({ appearance: mode.id })}
                className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  active
                    ? 'border-[var(--primary)] bg-[var(--soft-bg)] ring-1 ring-[var(--focus-ring)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]'
                }`}
              >
                <div
                  style={
                    active
                      ? { backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' }
                      : undefined
                  }
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    active ? '' : 'bg-[var(--background)] text-[var(--text-primary)]'
                  }`}
                >
                  <Icon size={17} />
                </div>
                <div>
                  <div className="text-xs font-extrabold text-[var(--text-primary)]">
                    {mode.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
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
