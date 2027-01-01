import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Check,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  Moon,
  Move,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  BUILTIN_LOGO_TEMPLATES,
  BuiltInLogoSvg,
  CafeLogo,
  CUSTOM_THEME_ID,
  LOGO_SHAPE_OPTIONS,
  LOGO_TYPOGRAPHY_OPTIONS,
  deriveCafeInitials,
  generateThemeScaleFromHex,
  getThemeTokens,
  isValidHex,
  normalizeHex,
} from '@cafe/shared';
import api from '../../services/api';

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.svg'];
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, rgba(148, 163, 184, 0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(148, 163, 184, 0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148, 163, 184, 0.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(148, 163, 184, 0.16) 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
};

const getEffectivePalette = (themeId = 'emerald', appearance = 'light', primaryColor = '', useCustomPrimary = false) => {
  const base = getThemeTokens(themeId, appearance).palette;
  if ((themeId === CUSTOM_THEME_ID || useCustomPrimary) && isValidHex(primaryColor)) {
    const scale = generateThemeScaleFromHex(normalizeHex(primaryColor, base.primary), appearance);
    return {
      ...base,
      primary: scale.primary,
      secondary: scale.secondary,
      accent: scale.accent,
      primaryForeground: scale.primaryForeground,
      softBg: scale.softBg,
      softText: scale.softText,
    };
  }
  return base;
};

const normalizeDraftFromTenant = (branding = {}, fallbackName = 'Café') => {
  const themeId = branding.theme || 'emerald';
  const appearance = branding.appearance || 'light';
  const palette = getEffectivePalette(
    themeId,
    appearance,
    branding.primaryColor,
    branding.useCustomPrimary
  );
  const displayName = branding.cafeDisplayName || fallbackName || 'Café';

  const rawCfg = branding.logoConfig || {};
  const rawUrl =
    rawCfg.type === 'builtin'
      ? ''
      : (rawCfg.imageUrl || branding.logo || '');
  const type = rawCfg.type === 'custom' && rawUrl
    ? 'custom'
    : (rawCfg.type === 'builtin' ? 'builtin' : (rawUrl ? 'custom' : 'builtin'));

  const customColors = Boolean(rawCfg.customization?.customColors);

  const logoConfig = {
    type,
    imageUrl: rawUrl,
    format: rawCfg.format || '',
    templateId: rawCfg.templateId || 'classic-coffee-cup',
    customization: {
      cafeName: rawCfg.customization?.cafeName || displayName,
      initials: rawCfg.customization?.initials || deriveCafeInitials(displayName),
      backgroundColor: customColors && rawCfg.customization?.backgroundColor
        ? rawCfg.customization.backgroundColor
        : palette.primary,
      symbolColor: customColors && rawCfg.customization?.symbolColor
        ? rawCfg.customization.symbolColor
        : '#FFFFFF',
      textColor: customColors && rawCfg.customization?.textColor
        ? rawCfg.customization.textColor
        : '#FFFFFF',
      typography: rawCfg.customization?.typography || 'display',
      customColors,
    },
  };

  const rawSettings = branding.logoSettings || {};
  const logoSettings = {
    shape: rawSettings.shape || 'square',
    variant: rawSettings.variant || appearance || 'light',
    backgroundColor: rawSettings.backgroundColor || '#FFFFFF',
    symbolColor: rawSettings.symbolColor || palette.primary,
    textColor: rawSettings.textColor || palette.textPrimary,
    zoom: Number(rawSettings.zoom || 1),
    offsetX: Number(rawSettings.offsetX || 0),
    offsetY: Number(rawSettings.offsetY || 0),
  };

  return { logoConfig, logoSettings };
};

export default function CafeLogoManager({
  tenant,
  savedBranding,
  cafeDisplayName,
  themeId = 'emerald',
  appearance = 'light',
  primaryColor = '',
  useCustomPrimary = false,
  onDraftChange,
  onCommitted,
}) {
  const initialDraft = normalizeDraftFromTenant(savedBranding, cafeDisplayName);
  const [activeTab, setActiveTab] = useState(
    initialDraft.logoConfig.type === 'custom' ? 'upload' : 'builtin'
  );
  const [logoConfig, setLogoConfig] = useState(initialDraft.logoConfig);
  const [logoSettings, setLogoSettings] = useState(initialDraft.logoSettings);
  const [previewMode, setPreviewMode] = useState('light');
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadedDimensions, setUploadedDimensions] = useState(null);
  const [savingLogo, setSavingLogo] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [isDraggingPosition, setIsDraggingPosition] = useState(false);

  const fileInputRef = useRef(null);
  const dragOriginRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });
  const livePreviewRef = useRef(null);
  const uploadSectionRef = useRef(null);

  // Sync draft when server branding changes cleanly without overriding active unsaved draft edits
  useEffect(() => {
    if (dirty) return;
    const synced = normalizeDraftFromTenant(savedBranding, cafeDisplayName);
    setLogoConfig(synced.logoConfig);
    setLogoSettings(synced.logoSettings);
    setActiveTab(synced.logoConfig.type === 'custom' ? 'upload' : 'builtin');
  }, [savedBranding, cafeDisplayName, dirty]);

  // Keep built-in logo synced with theme when customColors is false
  useEffect(() => {
    if (logoConfig.type === 'custom') return;
    if (logoConfig.customization?.customColors) return;
    const palette = getEffectivePalette(
      themeId,
      logoSettings.variant || appearance,
      primaryColor,
      useCustomPrimary
    );
    setLogoConfig((prev) => ({
      ...prev,
      customization: {
        ...prev.customization,
        cafeName: prev.customization?.cafeName || cafeDisplayName || 'Café',
        backgroundColor: palette.primary,
        symbolColor: palette.primaryForeground || '#FFFFFF',
        textColor: palette.primaryForeground || '#FFFFFF',
      },
    }));
  }, [themeId, appearance, primaryColor, useCustomPrimary, logoSettings.variant, logoConfig.type, logoConfig.customization?.customColors, cafeDisplayName]);

  const emitDraftPreview = (nextConfig, nextSettings) => {
    setDirty(true);
    const nextLogoUrl = nextConfig.type === 'custom' ? nextConfig.imageUrl : '';
    onDraftChange?.({
      logo: nextLogoUrl,
      logoConfig: nextConfig,
      logoSettings: nextSettings,
    });
  };

  const updateConfig = (updater) => {
    const next = typeof updater === 'function' ? updater(logoConfig) : { ...logoConfig, ...updater };
    setLogoConfig(next);
    emitDraftPreview(next, logoSettings);
  };

  const updateSettings = (patch) => {
    const next = { ...logoSettings, ...patch };
    setLogoSettings(next);
    emitDraftPreview(logoConfig, next);
  };

  const validateImageDimensionsClient = (file) =>
    new Promise((resolve, reject) => {
      if (file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')) {
        const reader = new FileReader();
        reader.onload = () => {
          const content = String(reader.result || '');
          if (!/<svg[\s>]/i.test(content)) {
            reject(new Error('Invalid SVG file: missing <svg> root element.'));
            return;
          }
          if (/<script|on[a-z]+\s*=|javascript:/i.test(content)) {
            reject(new Error('SVG contains forbidden scripts or event attributes and was blocked.'));
            return;
          }
          resolve({ width: 512, height: 512 });
        };
        reader.onerror = () => reject(new Error('Unable to inspect SVG file.'));
        reader.readAsText(file);
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        const dims = { width: img.naturalWidth, height: img.naturalHeight };
        URL.revokeObjectURL(objectUrl);
        if (dims.width < 32 || dims.height < 32) {
          reject(new Error('Logo image is too small. Minimum resolution is 32×32 px.'));
          return;
        }
        resolve(dims);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('The selected file is not a readable image.'));
      };
      img.src = objectUrl;
    });

  const handleFileSelected = async (file) => {
    if (!file) return;
    setUploadError('');

    const ext = `.${String(file.name || '').split('.').pop().toLowerCase()}`;
    const mime = String(file.type || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext) || !ALLOWED_MIME_TYPES.has(mime)) {
      const errMsg = 'Unsupported file format. Upload PNG, JPG/JPEG, SVG, or WEBP.';
      setUploadError(errMsg);
      toast.error(errMsg);
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      const errMsg = 'File size exceeds 5 MB limit. Please upload a smaller image.';
      setUploadError(errMsg);
      toast.error(errMsg);
      return;
    }

    try {
      const dims = await validateImageDimensionsClient(file);
      setUploadedDimensions(dims);
    } catch (validationErr) {
      const msg = validationErr.message || 'Image validation failed.';
      setUploadError(msg);
      toast.error(msg);
      return;
    }

    const formData = new FormData();
    formData.append('logo', file);

    setUploading(true);
    setUploadProgress(5);
    try {
      const { data } = await api.post('/cafes/current/logo/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.min(95, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      });

      setUploadProgress(100);
      const nextConfig = {
        ...logoConfig,
        type: 'custom',
        imageUrl: data.imageUrl,
        format: data.format || ext.slice(1),
      };
      const nextSettings = {
        ...logoSettings,
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
      };
      setLogoConfig(nextConfig);
      setLogoSettings(nextSettings);
      setActiveTab('upload');
      emitDraftPreview(nextConfig, nextSettings);
      toast.success('Logo uploaded to staging. Click Save Logo to publish across all panels.');
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to upload logo.';
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveLogo = async () => {
    if (logoConfig.type === 'custom' && !logoConfig.imageUrl) {
      toast.error('Please upload a logo image first or choose a built-in template.');
      return;
    }

    setSavingLogo(true);
    try {
      const { data } = await api.put('/cafes/current/logo', {
        logoConfig,
        logoSettings,
      });
      const savedBranding = data?.branding || data?.tenant?.branding;
      if (!data?.success || !savedBranding?.logoConfig) {
        throw new Error('The server did not confirm the saved logo configuration. Please retry.');
      }
      tenant?.commitTenantBranding?.(data.tenant || { branding: savedBranding });
      onCommitted?.(data);
      setDirty(false);
      setUploadProgress(0);
      toast.success('Café logo saved & synchronized across all connected panels.');
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Failed to save café logo.');
    } finally {
      setSavingLogo(false);
    }
  };

  const handleCancelDraft = () => {
    const reverted = normalizeDraftFromTenant(savedBranding, cafeDisplayName);
    setLogoConfig(reverted.logoConfig);
    setLogoSettings(reverted.logoSettings);
    setActiveTab(reverted.logoConfig.type === 'custom' ? 'upload' : 'builtin');
    setUploadError('');
    setUploadProgress(0);
    setDirty(false);
    tenant?.clearBrandingPreview?.();
    toast.success('Logo changes discarded.');
  };

  const handleRemoveLogo = async () => {
    setSavingLogo(true);
    try {
      const { data } = await api.delete('/cafes/current/logo');
      if (data?.tenant) {
        tenant?.commitTenantBranding?.(data.tenant);
        onCommitted?.(data);
        const synced = normalizeDraftFromTenant(data.branding, cafeDisplayName);
        setLogoConfig(synced.logoConfig);
        setLogoSettings(synced.logoSettings);
        setActiveTab('builtin');
      }
      setDirty(false);
      setUploadError('');
      setUploadedDimensions(null);
      toast.success('Custom logo removed; reverted to default built-in emblem.');
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Unable to remove logo.');
    } finally {
      setSavingLogo(false);
    }
  };

  const handleRestoreDefault = () => {
    const palette = getEffectivePalette(themeId, appearance, primaryColor, useCustomPrimary);
    const nextConfig = {
      ...logoConfig,
      type: 'builtin',
      imageUrl: '',
      format: '',
      templateId: 'classic-coffee-cup',
      customization: {
        cafeName: cafeDisplayName || 'Café',
        initials: deriveCafeInitials(cafeDisplayName || 'Café'),
        backgroundColor: palette.primary,
        symbolColor: palette.primaryForeground || '#FFFFFF',
        textColor: palette.primaryForeground || '#FFFFFF',
        typography: 'display',
        customColors: false,
      },
    };
    const nextSettings = {
      ...logoSettings,
      shape: 'square',
      variant: appearance || 'light',
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    };
    setLogoConfig(nextConfig);
    setLogoSettings(nextSettings);
    setActiveTab('builtin');
    emitDraftPreview(nextConfig, nextSettings);
    toast('Previewing default Classic Coffee Cup template. Click Save Logo to publish.', {
      icon: '☕',
    });
  };

  const handleRestorePreviousLogo = async () => {
    setSavingLogo(true);
    try {
      const { data } = await api.post('/cafes/current/logo/restore-previous');
      if (data?.tenant) {
        tenant?.commitTenantBranding?.(data.tenant);
        onCommitted?.(data);
        const synced = normalizeDraftFromTenant(data.branding, cafeDisplayName);
        setLogoConfig(synced.logoConfig);
        setLogoSettings(synced.logoSettings);
        setActiveTab(synced.logoConfig.type === 'custom' ? 'upload' : 'builtin');
      }
      setDirty(false);
      toast.success('Previous logo restored & synced live.');
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'No previous logo available.');
    } finally {
      setSavingLogo(false);
    }
  };

  const handleApplyThemeColors = () => {
    const palette = getEffectivePalette(
      themeId,
      logoSettings.variant || appearance,
      primaryColor,
      useCustomPrimary
    );
    updateConfig((prev) => ({
      ...prev,
      customization: {
        ...prev.customization,
        backgroundColor: palette.primary,
        symbolColor: palette.primaryForeground || '#FFFFFF',
        textColor: palette.primaryForeground || '#FFFFFF',
        customColors: false,
      },
    }));
    toast.success('Matched built-in logo colors to your active café theme.');
  };

  const selectedTemplateMeta =
    BUILTIN_LOGO_TEMPLATES.find((item) => item.id === logoConfig.templateId) ||
    BUILTIN_LOGO_TEMPLATES[0];

  const previewTenantObj = {
    name: logoConfig.customization?.cafeName || cafeDisplayName || 'Café',
    logoUrl: logoConfig.type === 'custom' ? logoConfig.imageUrl : '',
    branding: {
      theme: themeId,
      appearance: previewMode,
      primaryColor,
      useCustomPrimary,
      cafeDisplayName: logoConfig.customization?.cafeName || cafeDisplayName || 'Café',
      logo: logoConfig.type === 'custom' ? logoConfig.imageUrl : '',
      logoConfig,
      logoSettings: { ...logoSettings, variant: previewMode },
    },
  };

  const previewPalette = getEffectivePalette(themeId, previewMode, primaryColor, useCustomPrimary);

  const onDragStart = (e) => {
    if (logoConfig.type !== 'custom' || !logoConfig.imageUrl) return;
    setIsDraggingPosition(true);
    dragOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: logoSettings.offsetX || 0,
      offsetY: logoSettings.offsetY || 0,
    };
  };

  const onDragMove = (e) => {
    if (!isDraggingPosition) return;
    const dx = Math.round(((e.clientX - dragOriginRef.current.x) / 140) * 50);
    const dy = Math.round(((e.clientY - dragOriginRef.current.y) / 140) * 50);
    updateSettings({
      offsetX: Math.max(-50, Math.min(50, dragOriginRef.current.offsetX + dx)),
      offsetY: Math.max(-50, Math.min(50, dragOriginRef.current.offsetY + dy)),
    });
  };

  const onDragEnd = () => {
    setIsDraggingPosition(false);
  };

  return (
    <section
      id="cafe-logo-management"
      className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs space-y-6"
    >
      {/* Header + Quick Action Toolbar */}
      <div className="flex flex-col gap-4 border-b border-theme-divider pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-base font-extrabold text-theme-text-primary">
              Café Logo &amp; Built-in Library
            </h3>
            {dirty && (
              <span className="inline-flex items-center gap-1 rounded-full border border-theme-warning-border bg-theme-warning-bg px-2.5 py-0.5 text-[10px] font-bold text-theme-warning-text">
                <Sparkles size={11} />
                Unsaved Draft
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-theme-text-secondary">
            Upload a high-resolution custom logo or customize a vector template. Changes sync instantly across Admin, POS, KDS, Customer, Staff &amp; Receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {savedBranding?.hasPreviousLogo && (
            <button
              type="button"
              onClick={handleRestorePreviousLogo}
              disabled={savingLogo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-background px-3 py-2 text-xs font-bold text-theme-text-primary hover:border-theme-primary transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={13} />
              Restore Previous Logo
            </button>
          )}
          {dirty && (
            <button
              type="button"
              onClick={handleCancelDraft}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-bold text-theme-text-secondary hover:text-theme-text-primary transition cursor-pointer"
            >
              <X size={13} />
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveLogo}
            disabled={savingLogo || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-theme-primary px-4 py-2 text-xs font-bold text-theme-primary-foreground shadow-sm hover:bg-theme-primary-hover transition cursor-pointer disabled:opacity-50"
          >
            {savingLogo ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>{savingLogo ? 'Saving...' : 'Save Logo'}</span>
          </button>
        </div>
      </div>

      {/* Currently Active Large Logo Spotlight */}
      <div className="flex flex-col gap-5 rounded-2xl border border-theme-border bg-theme-background p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-5 min-w-0">
          <div
            style={logoConfig.type === 'custom' ? CHECKERBOARD_STYLE : undefined}
            className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border border-theme-border bg-theme-surface p-2 shadow-sm"
          >
            <CafeLogo
              tenant={previewTenantObj}
              logoConfig={logoConfig}
              logoSettings={logoSettings}
              name={logoConfig.customization?.cafeName || cafeDisplayName || 'Café'}
              size={88}
            />
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-theme-primary-subtle px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-theme-primary-text">
                <Check size={11} />
                {dirty ? 'Previewing Selection' : 'Currently Active Logo'}
              </span>
              <span className="rounded-full border border-theme-border bg-theme-surface px-2.5 py-0.5 text-[10px] font-bold uppercase text-theme-text-secondary">
                {logoConfig.type === 'custom'
                  ? `Custom ${String(logoConfig.format || 'Image').toUpperCase()}`
                  : selectedTemplateMeta.name}
              </span>
            </div>
            <h4 className="font-display text-base font-extrabold text-theme-text-primary truncate">
              {logoConfig.customization?.cafeName || cafeDisplayName || 'Your Café'}
            </h4>
            <p className="text-xs text-theme-text-secondary">
              Shape: <span className="font-semibold capitalize">{logoSettings.shape}</span> · Variant:{' '}
              <span className="font-semibold capitalize">{logoSettings.variant}</span>
              {uploadedDimensions && logoConfig.type === 'custom'
                ? ` · ${uploadedDimensions.width}×${uploadedDimensions.height} px`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              if (activeTab === 'upload') fileInputRef.current?.click();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-bold text-theme-text-primary hover:border-theme-primary transition cursor-pointer"
          >
            <UploadCloud size={13} />
            Change Logo
          </button>
          <button
            type="button"
            onClick={() => livePreviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-bold text-theme-text-primary hover:border-theme-primary transition cursor-pointer"
          >
            <Eye size={13} />
            Preview Logo
          </button>
          {logoConfig.type === 'custom' && (
            <button
              type="button"
              onClick={handleRemoveLogo}
              disabled={savingLogo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3 py-2 text-xs font-bold text-theme-danger-text hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={13} />
              Remove Logo
            </button>
          )}
          <button
            type="button"
            onClick={handleRestoreDefault}
            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-bold text-theme-text-secondary hover:text-theme-text-primary transition cursor-pointer"
          >
            <RotateCcw size={13} />
            Restore Default
          </button>
        </div>
      </div>

      {/* Main Selection Tabs: Upload vs Built-in Library */}
      <div ref={uploadSectionRef} className="space-y-5">
        <div className="flex flex-wrap gap-2 border-b border-theme-divider pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === 'upload'
                ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                : 'border border-theme-border bg-theme-background text-theme-text-secondary hover:text-theme-text-primary'
            }`}
          >
            <UploadCloud size={14} />
            Upload Your Own Logo
            {logoConfig.type === 'custom' && (
              <span className="ml-1 rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">Active</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('builtin')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              activeTab === 'builtin'
                ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                : 'border border-theme-border bg-theme-background text-theme-text-secondary hover:text-theme-text-primary'
            }`}
          >
            <Layers size={14} />
            Choose Built-in Logo (5 Templates)
            {logoConfig.type === 'builtin' && (
              <span className="ml-1 rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">Active</span>
            )}
          </button>
        </div>

        {/* TAB 1: UPLOAD YOUR OWN LOGO */}
        {activeTab === 'upload' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Drag & Drop + Validation + Progress */}
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) handleFileSelected(dropped);
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 text-center transition ${
                  dragOver
                    ? 'border-theme-primary bg-theme-primary-subtle'
                    : 'border-theme-border bg-theme-background hover:border-theme-primary'
                }`}
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-theme-primary-subtle text-theme-primary-text shadow-2xs">
                  {uploading ? <Loader2 size={22} className="animate-spin" /> : <UploadCloud size={22} />}
                </div>
                <p className="text-sm font-bold text-theme-text-primary">
                  Drag &amp; drop your café logo here
                </p>
                <p className="mt-1 text-xs text-theme-text-secondary">
                  PNG (transparent supported), JPG/JPEG, sanitized SVG, or WEBP up to 5 MB
                </p>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-theme-primary px-4 py-2 text-xs font-bold text-theme-primary-foreground shadow-xs hover:bg-theme-primary-hover transition cursor-pointer disabled:opacity-60"
                >
                  <ImageIcon size={14} />
                  <span>{uploading ? 'Uploading...' : 'Browse Files'}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  className="hidden"
                />
              </div>

              {uploading && (
                <div className="space-y-1.5 rounded-xl border border-theme-border bg-theme-background p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-theme-text-primary">
                    <span>Validating &amp; storing asset securely...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-theme-surface-elevated">
                    <div
                      style={{ width: `${uploadProgress}%` }}
                      className="h-full rounded-full bg-theme-primary transition-all duration-150"
                    />
                  </div>
                </div>
              )}

              {uploadError && (
                <div
                  role="alert"
                  className="rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3.5 py-2.5 text-xs font-semibold text-theme-danger-text"
                >
                  {uploadError}
                </div>
              )}

              {/* Shape Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-theme-text-primary">
                  Logo Framing Style
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {LOGO_SHAPE_OPTIONS.map((option) => {
                    const selected = logoSettings.shape === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => updateSettings({ shape: option.id })}
                        className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                          selected
                            ? 'border-theme-primary bg-theme-primary-subtle text-theme-primary-text ring-1 ring-[var(--theme-focus-ring)]'
                            : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:text-theme-text-primary'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive Crop, Reposition, Zoom & Aspect Previews */}
            <div className="space-y-4 rounded-2xl border border-theme-border bg-theme-background p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-theme-text-primary flex items-center gap-1.5">
                  <Move size={13} className="text-theme-primary-text" />
                  Crop, Reposition &amp; Zoom (Aspect Ratio Preserved)
                </span>
                <button
                  type="button"
                  onClick={() => updateSettings({ zoom: 1, offsetX: 0, offsetY: 0 })}
                  className="text-[11px] font-bold text-theme-primary-text hover:underline cursor-pointer"
                >
                  Reset Framing
                </button>
              </div>

              {logoConfig.type === 'custom' && logoConfig.imageUrl ? (
                <>
                  <div
                    style={CHECKERBOARD_STYLE}
                    onMouseDown={onDragStart}
                    onMouseMove={onDragMove}
                    onMouseUp={onDragEnd}
                    onMouseLeave={onDragEnd}
                    className={`relative mx-auto flex h-44 w-full items-center justify-center overflow-hidden rounded-2xl border border-theme-border select-none ${
                      isDraggingPosition ? 'cursor-grabbing' : 'cursor-grab'
                    }`}
                  >
                    <img
                      src={logoConfig.imageUrl}
                      alt="Interactive logo crop preview"
                      draggable={false}
                      style={{
                        transform: `translate(${logoSettings.offsetX || 0}%, ${logoSettings.offsetY || 0}%) scale(${logoSettings.zoom || 1})`,
                      }}
                      className="max-h-36 max-w-[85%] object-contain pointer-events-none transition-transform duration-75"
                    />
                    <span className="pointer-events-none absolute bottom-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
                      Drag to reposition
                    </span>
                  </div>

                  {/* Zoom + X/Y Fine Controls */}
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="flex w-24 items-center gap-1 font-semibold text-theme-text-secondary">
                        <ZoomIn size={13} /> Zoom ({Number(logoSettings.zoom || 1).toFixed(2)}×)
                      </span>
                      <input
                        type="range"
                        min="0.6"
                        max="2.5"
                        step="0.05"
                        value={logoSettings.zoom || 1}
                        onChange={(e) => updateSettings({ zoom: Number(e.target.value) })}
                        className="flex-1 accent-[var(--theme-primary)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-theme-text-secondary">
                          Horizontal ({logoSettings.offsetX || 0}%)
                        </span>
                        <input
                          type="range"
                          min="-50"
                          max="50"
                          step="1"
                          value={logoSettings.offsetX || 0}
                          onChange={(e) => updateSettings({ offsetX: Number(e.target.value) })}
                          className="w-full accent-[var(--theme-primary)]"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-theme-text-secondary">
                          Vertical ({logoSettings.offsetY || 0}%)
                        </span>
                        <input
                          type="range"
                          min="-50"
                          max="50"
                          step="1"
                          value={logoSettings.offsetY || 0}
                          onChange={(e) => updateSettings({ offsetY: Number(e.target.value) })}
                          className="w-full accent-[var(--theme-primary)]"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Square & Horizontal Previews */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl border border-theme-border bg-theme-surface p-2.5 text-center">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-theme-text-secondary">
                        Square Badge
                      </p>
                      <div className="flex justify-center">
                        <CafeLogo
                          tenant={previewTenantObj}
                          logoConfig={logoConfig}
                          logoSettings={logoSettings}
                          shape="square"
                          size={48}
                        />
                      </div>
                    </div>
                    <div className="rounded-xl border border-theme-border bg-theme-surface p-2.5 text-center">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-theme-text-secondary">
                        Horizontal Lockup
                      </p>
                      <div className="flex justify-center">
                        <CafeLogo
                          tenant={previewTenantObj}
                          logoConfig={logoConfig}
                          logoSettings={logoSettings}
                          shape="horizontal"
                          showWordmark
                          size={40}
                          wordmarkClassName="text-xs text-theme-text-primary"
                        />
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-theme-border bg-theme-surface p-5 text-center">
                  <ImageIcon size={28} className="mb-2 text-theme-text-secondary opacity-60" />
                  <p className="text-xs font-bold text-theme-text-primary">
                    No custom logo uploaded yet
                  </p>
                  <p className="mt-1 text-[11px] text-theme-text-secondary">
                    Upload a PNG, JPG, SVG, or WEBP file on the left to adjust crop, zoom, and framing.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CHOOSE BUILT-IN LOGO (5 TEMPLATES + CUSTOMIZATION) */}
        {activeTab === 'builtin' && (
          <div className="space-y-6">
            {/* 5 Templates Grid */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
              {BUILTIN_LOGO_TEMPLATES.map((tpl) => {
                const isSelected = logoConfig.type === 'builtin' && logoConfig.templateId === tpl.id;
                const c = logoConfig.customization || {};
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      updateConfig((prev) => ({
                        ...prev,
                        type: 'builtin',
                        templateId: tpl.id,
                      }));
                    }}
                    className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition cursor-pointer ${
                      isSelected
                        ? 'border-theme-primary bg-theme-primary-subtle ring-2 ring-[var(--theme-focus-ring)] shadow-sm'
                        : 'border-theme-border bg-theme-surface hover:border-theme-primary/60 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl shadow-xs">
                        <BuiltInLogoSvg
                          templateId={tpl.id}
                          cafeName={c.cafeName || cafeDisplayName || 'Café'}
                          initials={c.initials || deriveCafeInitials(cafeDisplayName || 'Café')}
                          backgroundColor={c.backgroundColor || previewPalette.primary}
                          symbolColor={c.symbolColor || '#FFFFFF'}
                          textColor={c.textColor || '#FFFFFF'}
                          typography={c.typography || 'display'}
                          shape={logoSettings.shape}
                        />
                      </div>
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-theme-primary px-2 py-0.5 text-[10px] font-bold text-theme-primary-foreground">
                          <Check size={10} />
                          Selected
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1">
                      <div className="font-display text-xs font-extrabold text-theme-text-primary">
                        {tpl.name}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-theme-primary-text">
                        {tpl.styleTag}
                      </div>
                      <p className="text-[11px] leading-snug text-theme-text-secondary">
                        {tpl.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Customization Controls */}
            <div className="rounded-2xl border border-theme-border bg-theme-background p-5 space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-theme-text-primary">
                    <Palette size={14} className="text-theme-primary-text" />
                    Built-in Logo Customization
                  </h4>
                  <p className="text-[11px] text-theme-text-secondary">
                    Customize typography, initials, badge shape, and palette overrides for your selected template.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleApplyThemeColors}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-1.5 text-xs font-bold text-theme-text-primary hover:border-theme-primary transition cursor-pointer"
                >
                  <Sparkles size={12} className="text-theme-primary-text" />
                  Use Active Theme Palette
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                    Logo Café Name
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={logoConfig.customization?.cafeName || ''}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        type: 'builtin',
                        customization: {
                          ...prev.customization,
                          cafeName: e.target.value,
                        },
                      }))
                    }
                    placeholder="Your Café Name"
                    className="h-9 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                    Monogram Initials (max 4)
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={logoConfig.customization?.initials || ''}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        type: 'builtin',
                        customization: {
                          ...prev.customization,
                          initials: e.target.value.toUpperCase(),
                        },
                      }))
                    }
                    placeholder="VR"
                    className="h-9 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-mono font-bold uppercase text-theme-input-text focus:border-theme-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                    Logo Shape
                  </label>
                  <select
                    value={logoSettings.shape}
                    onChange={(e) => updateSettings({ shape: e.target.value })}
                    className="h-9 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                  >
                    {LOGO_SHAPE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                    Typography
                  </label>
                  <select
                    value={logoConfig.customization?.typography || 'display'}
                    onChange={(e) =>
                      updateConfig((prev) => ({
                        ...prev,
                        type: 'builtin',
                        customization: {
                          ...prev.customization,
                          typography: e.target.value,
                        },
                      }))
                    }
                    className="h-9 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                  >
                    {LOGO_TYPOGRAPHY_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { key: 'backgroundColor', label: 'Background Color', fallback: previewPalette.primary },
                  { key: 'symbolColor', label: 'Symbol Color', fallback: '#FFFFFF' },
                  { key: 'textColor', label: 'Text Color', fallback: '#FFFFFF' },
                ].map(({ key, label, fallback }) => {
                  const val = logoConfig.customization?.[key] || fallback;
                  return (
                    <div key={key}>
                      <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                        {label}
                      </label>
                      <div className="flex items-center gap-2 rounded-xl border border-theme-input-border bg-theme-input-bg px-2.5 py-1.5">
                        <input
                          type="color"
                          value={val}
                          onChange={(e) =>
                            updateConfig((prev) => ({
                              ...prev,
                              type: 'builtin',
                              customization: {
                                ...prev.customization,
                                [key]: e.target.value,
                                customColors: true,
                              },
                            }))
                          }
                          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={val}
                          maxLength={7}
                          onChange={(e) => {
                            const nextHex = e.target.value;
                            updateConfig((prev) => ({
                              ...prev,
                              type: 'builtin',
                              customization: {
                                ...prev.customization,
                                [key]: nextHex,
                                customColors: true,
                              },
                            }))
                          }}
                          className="w-full bg-transparent font-mono text-xs font-semibold text-theme-input-text focus:outline-none"
                        />
                      </div>
                    </div>
                  );
                })}

                <div>
                  <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                    Light / Dark Variation
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'light', label: 'Light', Icon: Sun },
                      { id: 'dark', label: 'Dark', Icon: Moon },
                    ].map(({ id, label, Icon }) => {
                      const activeVar = logoSettings.variant === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateSettings({ variant: id })}
                          className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            activeVar
                              ? 'border-transparent bg-theme-primary text-theme-primary-foreground'
                              : 'border-theme-border bg-theme-surface text-theme-text-secondary'
                          }`}
                        >
                          <Icon size={13} />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Multi-Panel Logo Preview Section */}
      <div ref={livePreviewRef} className="space-y-4 border-t border-theme-divider pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 font-display text-sm font-extrabold text-theme-text-primary">
              <Eye size={15} className="text-theme-primary-text" />
              Live Logo Preview Across All Panels
            </h4>
            <p className="text-xs text-theme-text-secondary">
              Inspect how your logo renders across Admin, POS, KDS, Customer, Staff, Login, Loading &amp; Receipt screens.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-theme-border bg-theme-background p-1 self-start sm:self-auto">
            {[
              { id: 'light', label: 'Light Backdrop', Icon: Sun },
              { id: 'dark', label: 'Dark Backdrop', Icon: Moon },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreviewMode(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  previewMode === id
                    ? 'bg-theme-primary text-theme-primary-foreground shadow-2xs'
                    : 'text-theme-text-secondary hover:text-theme-text-primary'
                }`}
              >
                <Icon size={12} />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Admin Sidebar */}
          <div
            style={{ backgroundColor: previewPalette.sidebarBg, borderColor: previewPalette.sidebarBorder }}
            className="rounded-2xl border p-3.5 text-white space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">Admin Sidebar</div>
            <div className="flex items-center gap-2.5">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={34} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">{previewTenantObj.name}</div>
                <div className="text-[10px] opacity-75">Admin Console</div>
              </div>
            </div>
          </div>

          {/* 2. POS Header */}
          <div
            style={{ backgroundColor: previewPalette.surface, borderColor: previewPalette.border, color: previewPalette.textPrimary }}
            className="rounded-2xl border p-3.5 space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">POS Header</div>
            <div className="flex items-center gap-2.5">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={34} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">{previewTenantObj.name} POS</div>
                <div className="text-[10px] opacity-70">Terminal Ready</div>
              </div>
            </div>
          </div>

          {/* 3. KDS Sidebar */}
          <div
            style={{
              background: `linear-gradient(180deg, ${previewPalette.sidebarBg} 0%, ${previewPalette.sidebarSecondaryBg} 100%)`,
              borderColor: previewPalette.sidebarBorder,
            }}
            className="rounded-2xl border p-3.5 text-white space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">KDS Sidebar</div>
            <div className="flex items-center gap-2.5">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={34} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">{previewTenantObj.name}</div>
                <div className="text-[10px] opacity-75">Kitchen Station</div>
              </div>
            </div>
          </div>

          {/* 4. Customer Website Header */}
          <div
            style={{ backgroundColor: previewPalette.surface, borderColor: previewPalette.border, color: previewPalette.textPrimary }}
            className="rounded-2xl border p-3.5 space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">Customer Header</div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={32} />
                <span className="truncate text-xs font-extrabold">{previewTenantObj.name}</span>
              </div>
              <span
                style={{ backgroundColor: previewPalette.primary, color: previewPalette.primaryForeground }}
                className="rounded-full px-2 py-0.5 text-[10px] font-bold"
              >
                Menu
              </span>
            </div>
          </div>

          {/* 5. Staff Panel */}
          <div
            style={{ backgroundColor: previewPalette.surface, borderColor: previewPalette.border, color: previewPalette.textPrimary }}
            className="rounded-2xl border p-3.5 space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">Staff Panel</div>
            <div className="flex items-center gap-2.5">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={34} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">Team &amp; Security</div>
                <div className="truncate text-[10px] opacity-70">{previewTenantObj.name} Roster</div>
              </div>
            </div>
          </div>

          {/* 6. Login Page */}
          <div
            style={{ backgroundColor: previewPalette.background, borderColor: previewPalette.border, color: previewPalette.textPrimary }}
            className="rounded-2xl border p-3.5 text-center space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">Login Page</div>
            <div className="flex justify-center">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={38} />
            </div>
            <div className="truncate text-xs font-extrabold">{previewTenantObj.name} Sign In</div>
          </div>

          {/* 7. Loading Screen */}
          <div
            style={{
              backgroundColor: previewPalette.sidebarBg,
              borderColor: previewPalette.sidebarBorder,
              color: previewPalette.sidebarText,
            }}
            className="rounded-2xl border p-3.5 text-center space-y-1.5"
          >
            <div
              style={{ color: previewPalette.accent }}
              className="text-[10px] font-bold uppercase tracking-wider"
            >
              Loading Screen
            </div>
            <div className="flex justify-center">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={38} />
            </div>
            <div className="truncate text-[11px] font-bold">Preparing {previewTenantObj.name}...</div>
          </div>

          {/* 8. Receipt Header */}
          <div
            style={{
              backgroundColor: previewPalette.surface,
              borderColor: previewPalette.border,
              color: previewPalette.textPrimary,
            }}
            className="rounded-2xl border p-3.5 text-center space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">Receipt Header</div>
            <div className="flex justify-center">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={36} />
            </div>
            <div className="truncate font-display text-xs font-bold tracking-wide">
              {previewTenantObj.name} · TAX INVOICE
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
