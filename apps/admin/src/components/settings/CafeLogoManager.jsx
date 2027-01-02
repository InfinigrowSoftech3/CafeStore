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
  Type,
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

const LUXURY_COLOR_PRESETS = [
  {
    id: 'forest-gold',
    label: 'Forest & Gold',
    backgroundColor: '#FFFFFF',
    symbolColor: '#C89B3C',
    textColor: '#0F3D2E',
    transparentBg: true,
  },
  {
    id: 'espresso-bronze',
    label: 'Espresso & Bronze',
    backgroundColor: '#FAF6F0',
    symbolColor: '#B5834B',
    textColor: '#2B1B12',
    transparentBg: false,
  },
  {
    id: 'botanical-sage',
    label: 'Botanical Sage',
    backgroundColor: '#F4F8F5',
    symbolColor: '#2E6F4E',
    textColor: '#173A2B',
    transparentBg: false,
  },
  {
    id: 'obsidian-champagne',
    label: 'Noir & Champagne',
    backgroundColor: '#161D1A',
    symbolColor: '#D4B06A',
    textColor: '#F7F3EA',
    transparentBg: false,
  },
];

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

const getTemplateById = (templateId) =>
  BUILTIN_LOGO_TEMPLATES.find((t) => t.id === templateId) || BUILTIN_LOGO_TEMPLATES[0];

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

  const tpl = getTemplateById(rawCfg.templateId);
  const customColors = Boolean(rawCfg.customization?.customColors);

  const logoConfig = {
    type,
    imageUrl: rawUrl,
    format: rawCfg.format || '',
    templateId: tpl.id,
    customization: {
      cafeName: rawCfg.customization?.cafeName || displayName,
      tagline: rawCfg.customization?.tagline !== undefined
        ? rawCfg.customization.tagline
        : (branding.tagline || tpl.defaultTagline || ''),
      initials: rawCfg.customization?.initials || deriveCafeInitials(displayName),
      backgroundColor: customColors && rawCfg.customization?.backgroundColor
        ? rawCfg.customization.backgroundColor
        : (tpl.defaultBg || '#FFFFFF'),
      symbolColor: customColors && rawCfg.customization?.symbolColor
        ? rawCfg.customization.symbolColor
        : (tpl.defaultSymbolColor || '#C89B3C'),
      textColor: customColors && rawCfg.customization?.textColor
        ? rawCfg.customization.textColor
        : (tpl.defaultTextColor || palette.primary),
      typography: rawCfg.customization?.typography || tpl.defaultTypography || 'serif',
      customColors,
      transparentBg: rawCfg.customization?.transparentBg !== undefined
        ? Boolean(rawCfg.customization.transparentBg)
        : true,
      letterSpacing: Number.isFinite(Number(rawCfg.customization?.letterSpacing))
        ? Number(rawCfg.customization.letterSpacing)
        : 2,
      showBorder: Boolean(rawCfg.customization?.showBorder),
    },
  };

  const rawSettings = branding.logoSettings || {};
  const logoSettings = {
    shape: rawSettings.shape || 'original',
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
  const [studioBackdrop, setStudioBackdrop] = useState('light'); // 'light' | 'dark' | 'transparent'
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
      toast.error('Please upload a logo image first or choose a built-in logo.');
      return;
    }

    setSavingLogo(true);
    try {
      const { data } = await api.put('/cafes/current/logo', {
        logoConfig,
        logoSettings,
      });
      const updatedBranding = data?.branding || data?.tenant?.branding;
      if (!data?.success || !updatedBranding?.logoConfig) {
        throw new Error('The server did not confirm the saved logo configuration. Please retry.');
      }
      tenant?.commitTenantBranding?.(data.tenant || { branding: updatedBranding }, { broadcast: true });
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
        tenant?.commitTenantBranding?.(data.tenant, { broadcast: true });
        onCommitted?.(data);
        const synced = normalizeDraftFromTenant(data.branding, cafeDisplayName);
        setLogoConfig(synced.logoConfig);
        setLogoSettings(synced.logoSettings);
        setActiveTab('builtin');
      }
      setDirty(false);
      setUploadError('');
      setUploadedDimensions(null);
      toast.success('Custom logo removed; reverted to Classic Coffee Cup brand logo.');
    } catch (err) {
      toast.error(err?.response?.data?.error || err?.message || 'Unable to remove logo.');
    } finally {
      setSavingLogo(false);
    }
  };

  const handleRestoreDefault = () => {
    const tpl = getTemplateById('classic-coffee-cup');
    const nextConfig = {
      ...logoConfig,
      type: 'builtin',
      imageUrl: '',
      format: '',
      templateId: tpl.id,
      customization: {
        cafeName: cafeDisplayName || 'Café',
        tagline: tpl.defaultTagline,
        initials: deriveCafeInitials(cafeDisplayName || 'Café'),
        backgroundColor: tpl.defaultBg,
        symbolColor: tpl.defaultSymbolColor,
        textColor: tpl.defaultTextColor,
        typography: tpl.defaultTypography,
        customColors: false,
        transparentBg: true,
        letterSpacing: 2,
        showBorder: false,
      },
    };
    const nextSettings = {
      ...logoSettings,
      shape: 'original',
      variant: appearance || 'light',
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    };
    setLogoConfig(nextConfig);
    setLogoSettings(nextSettings);
    setActiveTab('builtin');
    emitDraftPreview(nextConfig, nextSettings);
    toast('Previewing default Classic Coffee Cup brand logo. Click Save Logo to publish.', {
      icon: '☕',
    });
  };

  const handleRestorePreviousLogo = async () => {
    setSavingLogo(true);
    try {
      const { data } = await api.post('/cafes/current/logo/restore-previous');
      if (data?.tenant) {
        tenant?.commitTenantBranding?.(data.tenant, { broadcast: true });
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
        backgroundColor: '#FFFFFF',
        symbolColor: palette.accent || '#C89B3C',
        textColor: palette.primary,
        customColors: true,
      },
    }));
    toast.success('Matched brand logo accents to your active café theme.');
  };

  const handleSelectTemplate = (tpl) => {
    updateConfig((prev) => {
      const prevCustom = prev.customization || {};
      const shouldKeepColors = Boolean(prevCustom.customColors);
      return {
        ...prev,
        type: 'builtin',
        templateId: tpl.id,
        customization: {
          ...prevCustom,
          cafeName: prevCustom.cafeName || cafeDisplayName || 'Café',
          tagline: prevCustom.tagline || tpl.defaultTagline,
          initials: prevCustom.initials || deriveCafeInitials(prevCustom.cafeName || cafeDisplayName || 'Café'),
          backgroundColor: shouldKeepColors ? prevCustom.backgroundColor : tpl.defaultBg,
          symbolColor: shouldKeepColors ? prevCustom.symbolColor : tpl.defaultSymbolColor,
          textColor: shouldKeepColors ? prevCustom.textColor : tpl.defaultTextColor,
          typography: prevCustom.typography || tpl.defaultTypography,
        },
      };
    });
  };

  const selectedTemplateMeta = getTemplateById(logoConfig.templateId);
  const c = logoConfig.customization || {};

  const previewTenantObj = {
    name: c.cafeName || cafeDisplayName || 'Café',
    logoUrl: logoConfig.type === 'custom' ? logoConfig.imageUrl : '',
    branding: {
      theme: themeId,
      appearance: previewMode,
      primaryColor,
      useCustomPrimary,
      cafeDisplayName: c.cafeName || cafeDisplayName || 'Café',
      tagline: c.tagline || '',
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

  const studioBackdropStyle =
    studioBackdrop === 'transparent'
      ? CHECKERBOARD_STYLE
      : studioBackdrop === 'dark'
      ? { backgroundColor: '#121B17' }
      : { backgroundColor: '#FFFFFF' };

  return (
    <section
      id="cafe-logo-management"
      className="rounded-3xl border border-theme-border bg-theme-surface p-5 sm:p-7 shadow-xs space-y-6"
    >
      {/* Header + Quick Action Toolbar */}
      <div className="flex flex-col gap-4 border-b border-theme-divider pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg font-extrabold tracking-tight text-theme-text-primary">
              Café Brand Logo Studio
            </h3>
            {dirty && (
              <span className="inline-flex items-center gap-1 rounded-full border border-theme-warning-border bg-theme-warning-bg px-2.5 py-0.5 text-[10px] font-bold text-theme-warning-text">
                <Sparkles size={11} />
                Unsaved Draft
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-theme-text-secondary">
            Choose a complete hospitality brand identity or upload your own high-resolution PNG/SVG logo. Saved independently for your café and synced across Admin, POS, KDS, Customer, Menus &amp; Invoices.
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
              Restore Previous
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

      {/* Currently Active Brand Logo Spotlight */}
      <div className="flex flex-col gap-5 rounded-2xl border border-theme-border bg-theme-background p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-5 min-w-0">
          <div
            style={logoConfig.type === 'custom' || c.transparentBg ? CHECKERBOARD_STYLE : undefined}
            className="relative flex h-28 w-28 sm:h-32 sm:w-32 shrink-0 items-center justify-center rounded-2xl border border-theme-border bg-white p-2 shadow-sm overflow-hidden"
          >
            {logoConfig.type === 'builtin' ? (
              <BuiltInLogoSvg
                templateId={logoConfig.templateId}
                cafeName={c.cafeName || cafeDisplayName || 'Café'}
                tagline={c.tagline || ''}
                initials={c.initials || deriveCafeInitials(cafeDisplayName || 'Café')}
                backgroundColor={c.backgroundColor || '#FFFFFF'}
                symbolColor={c.symbolColor || '#C89B3C'}
                textColor={c.textColor || '#0F3D2E'}
                typography={c.typography || 'serif'}
                shape={logoSettings.shape}
                transparentBg={Boolean(c.transparentBg)}
                showBorder={Boolean(c.showBorder)}
                letterSpacing={c.letterSpacing ?? 2}
                zoom={logoSettings.zoom || 1}
                variant="lockup"
              />
            ) : (
              <CafeLogo
                tenant={previewTenantObj}
                logoConfig={logoConfig}
                logoSettings={logoSettings}
                name={c.cafeName || cafeDisplayName || 'Café'}
                size={96}
              />
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-theme-primary-subtle px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-theme-primary-text">
                <Check size={11} />
                {dirty ? 'Previewing Draft' : 'Active Brand Logo'}
              </span>
              <span className="rounded-full border border-theme-border bg-theme-surface px-2.5 py-0.5 text-[10px] font-bold uppercase text-theme-text-secondary">
                {logoConfig.type === 'custom'
                  ? `Custom ${String(logoConfig.format || 'Image').toUpperCase()}`
                  : `${selectedTemplateMeta.name} · ${selectedTemplateMeta.category}`}
              </span>
            </div>
            <h4 className="font-display text-base font-extrabold text-theme-text-primary truncate">
              {c.cafeName || cafeDisplayName || 'Your Café'}
            </h4>
            {c.tagline && (
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-theme-text-secondary truncate">
                {c.tagline}
              </p>
            )}
            <p className="text-xs text-theme-text-secondary">
              Background:{' '}
              <span className="font-semibold">
                {logoConfig.type === 'custom' || c.transparentBg ? 'Transparent' : (c.backgroundColor || '#FFFFFF')}
              </span>{' '}
              · Shape: <span className="font-semibold capitalize">{logoSettings.shape}</span>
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
              setActiveTab('upload');
              uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-bold text-theme-text-primary hover:border-theme-primary transition cursor-pointer"
          >
            <UploadCloud size={13} />
            Upload Custom
          </button>
          <button
            type="button"
            onClick={() => livePreviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-bold text-theme-text-primary hover:border-theme-primary transition cursor-pointer"
          >
            <Eye size={13} />
            All Panel Previews
          </button>
          {logoConfig.type === 'custom' && (
            <button
              type="button"
              onClick={handleRemoveLogo}
              disabled={savingLogo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3 py-2 text-xs font-bold text-theme-danger-text hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={13} />
              Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleRestoreDefault}
            className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-xs font-bold text-theme-text-secondary hover:text-theme-text-primary transition cursor-pointer"
          >
            <RotateCcw size={13} />
            Default
          </button>
        </div>
      </div>

      {/* Main Mode Tabs */}
      <div ref={uploadSectionRef} className="space-y-6">
        <div className="flex flex-wrap gap-2 border-b border-theme-divider pb-3">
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
            Professional Brand Logos (5 Designs)
            {logoConfig.type === 'builtin' && (
              <span className="ml-1 rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">Active</span>
            )}
          </button>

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
            Upload Your Own Logo (PNG / SVG)
            {logoConfig.type === 'custom' && (
              <span className="ml-1 rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">Active</span>
            )}
          </button>
        </div>

        {/* TAB 1: PROFESSIONAL BRAND LOGO SELECTION + STUDIO CUSTOMIZATION */}
        {activeTab === 'builtin' && (
          <div className="space-y-6">
            {/* 5 Full Brand Identity Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
              {BUILTIN_LOGO_TEMPLATES.map((tpl) => {
                const isSelected = logoConfig.type === 'builtin' && logoConfig.templateId === tpl.id;
                const useCustomPalette = Boolean(c.customColors);
                const cardBg = useCustomPalette && !c.transparentBg ? c.backgroundColor : '#FFFFFF';
                const cardAccent = useCustomPalette ? c.symbolColor : tpl.defaultSymbolColor;
                const cardText = useCustomPalette ? c.textColor : tpl.defaultTextColor;
                const isDarkCardBg = !c.transparentBg && useCustomPalette && /^#[0-3]/i.test(cardBg);

                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    aria-pressed={isSelected}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? 'border-theme-primary bg-theme-surface ring-2 ring-[var(--theme-focus-ring)] shadow-md -translate-y-0.5'
                        : 'border-theme-border bg-theme-surface hover:border-theme-primary/50 hover:shadow-md hover:-translate-y-0.5'
                    }`}
                  >
                    {/* Large Brand Logo Showcase Area (NO teal square box!) */}
                    <div
                      style={{ backgroundColor: cardBg }}
                      className={`relative flex min-h-[208px] w-full items-center justify-center p-5 transition-colors ${
                        isDarkCardBg ? 'border-b border-white/10' : 'border-b border-theme-divider'
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-theme-primary px-2.5 py-1 text-[10px] font-bold text-theme-primary-foreground shadow-sm">
                          <Check size={10} strokeWidth={3} />
                          Selected
                        </span>
                      )}

                      <div className="h-[178px] w-full max-w-[196px] transition-transform duration-300 group-hover:scale-[1.04]">
                        <BuiltInLogoSvg
                          templateId={tpl.id}
                          cafeName={c.cafeName || cafeDisplayName || 'Café'}
                          tagline={c.tagline || tpl.defaultTagline}
                          initials={c.initials || deriveCafeInitials(c.cafeName || cafeDisplayName || 'Café')}
                          backgroundColor={cardBg}
                          symbolColor={cardAccent}
                          textColor={cardText}
                          typography={isSelected ? (c.typography || tpl.defaultTypography) : tpl.defaultTypography}
                          shape="original"
                          transparentBg={isSelected ? Boolean(c.transparentBg) : true}
                          showBorder={isSelected ? Boolean(c.showBorder) : false}
                          letterSpacing={isSelected ? (c.letterSpacing ?? 2) : 2}
                          zoom={isSelected ? (logoSettings.zoom || 1) : 1}
                          variant="lockup"
                        />
                      </div>
                    </div>

                    {/* Metadata */}
                    <div className="flex flex-1 flex-col gap-1.5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-theme-primary-text whitespace-nowrap">
                          {tpl.category}
                        </span>
                        <span className="rounded-full bg-theme-background px-2 py-0.5 text-[10px] font-medium text-theme-text-secondary whitespace-nowrap">
                          {tpl.styleTag}
                        </span>
                      </div>
                      <h4 className="font-display text-[15px] font-extrabold tracking-tight text-theme-text-primary">
                        {tpl.name}
                      </h4>
                      <p className="text-xs leading-relaxed text-theme-text-secondary">
                        {tpl.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Editable Logo Customization Studio */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
              {/* Left: Customization Controls */}
              <div className="rounded-2xl border border-theme-border bg-theme-background p-5 space-y-5">
                <div className="flex flex-col gap-2 border-b border-theme-divider pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-theme-text-primary">
                      <Palette size={14} className="text-theme-primary-text" />
                      Customize Selected Logo
                    </h4>
                    <p className="mt-0.5 text-[11px] text-theme-text-secondary">
                      Customizations are saved strictly to your café tenant — the original built-in artwork is never overwritten.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleApplyThemeColors}
                    className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-1.5 text-xs font-bold text-theme-text-primary hover:border-theme-primary transition cursor-pointer self-start sm:self-auto"
                  >
                    <Sparkles size={12} className="text-theme-primary-text" />
                    Match Active Theme
                  </button>
                </div>

                {/* Brand Text */}
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-theme-text-secondary">
                    <Type size={13} />
                    Brand Copy &amp; Typography
                  </div>

                  <div className="grid grid-cols-1 items-end gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                        Café Name
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={c.cafeName || ''}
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
                        className="h-9.5 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                        Tagline
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={c.tagline || ''}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            type: 'builtin',
                            customization: {
                              ...prev.customization,
                              tagline: e.target.value,
                            },
                          }))
                        }
                        placeholder="ARTISAN ROASTERS"
                        className="h-9.5 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                        Initials (max 4)
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={c.initials || ''}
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
                        className="h-9.5 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 font-mono text-xs font-bold uppercase text-theme-input-text focus:border-theme-primary focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                        Typography
                      </label>
                      <select
                        value={c.typography || 'serif'}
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
                        className="h-9.5 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                      >
                        {LOGO_TYPOGRAPHY_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                        Framing Shape
                      </label>
                      <select
                        value={logoSettings.shape}
                        onChange={(e) => updateSettings({ shape: e.target.value })}
                        className="h-9.5 w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 text-xs font-semibold text-theme-input-text focus:border-theme-primary focus:outline-none"
                      >
                        {LOGO_SHAPE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-bold text-theme-text-primary">
                        <span>Logo Size</span>
                        <span className="font-mono text-[11px] text-theme-primary-text">
                          {Math.round(Number(logoSettings.zoom || 1) * 100)}%
                        </span>
                      </label>
                      <input
                        type="range"
                        min="0.7"
                        max="1.35"
                        step="0.05"
                        value={logoSettings.zoom || 1}
                        onChange={(e) => updateSettings({ zoom: Number(e.target.value) })}
                        className="mt-2 w-full accent-[var(--theme-primary)]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-bold text-theme-text-primary">
                        <span>Letter Spacing</span>
                        <span className="font-mono text-[11px] text-theme-primary-text">
                          {c.letterSpacing ?? 2}
                        </span>
                      </label>
                      <input
                        type="range"
                        min="-1"
                        max="10"
                        step="0.5"
                        value={c.letterSpacing ?? 2}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            type: 'builtin',
                            customization: {
                              ...prev.customization,
                              letterSpacing: Number(e.target.value),
                            },
                          }))
                        }
                        className="mt-2 w-full accent-[var(--theme-primary)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Colors & Background */}
                <div className="space-y-3 border-t border-theme-divider pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text-secondary">
                      Brand Colors &amp; Background
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {LUXURY_COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateConfig((prev) => ({
                              ...prev,
                              type: 'builtin',
                              customization: {
                                ...prev.customization,
                                backgroundColor: preset.backgroundColor,
                                symbolColor: preset.symbolColor,
                                textColor: preset.textColor,
                                transparentBg: preset.transparentBg,
                                customColors: true,
                              },
                            }))
                          }
                          className="inline-flex items-center gap-1.5 rounded-full border border-theme-border bg-theme-surface px-2.5 py-1 text-[10px] font-bold text-theme-text-secondary hover:border-theme-primary hover:text-theme-text-primary transition cursor-pointer"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-black/10"
                            style={{ backgroundColor: preset.textColor }}
                          />
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-black/10 -ml-2"
                            style={{ backgroundColor: preset.symbolColor }}
                          />
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 items-end gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      { key: 'backgroundColor', label: 'Background', fallback: '#FFFFFF' },
                      { key: 'symbolColor', label: 'Accent Color', fallback: '#C89B3C' },
                      { key: 'textColor', label: 'Text Color', fallback: '#0F3D2E' },
                    ].map(({ key, label, fallback }) => {
                      const val = c[key] || fallback;
                      const isDisabledBg = key === 'backgroundColor' && Boolean(c.transparentBg);
                      return (
                        <div key={key} className={isDisabledBg ? 'opacity-50' : ''}>
                          <label className="mb-1 block text-xs font-bold text-theme-text-primary">
                            {label}
                          </label>
                          <div className="flex items-center gap-2 rounded-xl border border-theme-input-border bg-theme-input-bg px-2.5 py-1.5">
                            <input
                              type="color"
                              disabled={isDisabledBg}
                              value={val}
                              onChange={(e) =>
                                updateConfig((prev) => ({
                                  ...prev,
                                  type: 'builtin',
                                  customization: {
                                    ...prev.customization,
                                    [key]: e.target.value,
                                    customColors: true,
                                    ...(key === 'backgroundColor' ? { transparentBg: false } : {}),
                                  },
                                }))
                              }
                              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0 disabled:cursor-not-allowed"
                            />
                            <input
                              type="text"
                              disabled={isDisabledBg}
                              value={val}
                              maxLength={7}
                              onChange={(e) =>
                                updateConfig((prev) => ({
                                  ...prev,
                                  type: 'builtin',
                                  customization: {
                                    ...prev.customization,
                                    [key]: e.target.value,
                                    customColors: true,
                                    ...(key === 'backgroundColor' ? { transparentBg: false } : {}),
                                  },
                                }))
                              }
                              className="w-full bg-transparent font-mono text-xs font-semibold text-theme-input-text focus:outline-none disabled:cursor-not-allowed"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Toggles */}
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-theme-text-primary">
                      <input
                        type="checkbox"
                        checked={Boolean(c.transparentBg)}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            type: 'builtin',
                            customization: {
                              ...prev.customization,
                              transparentBg: e.target.checked,
                            },
                          }))
                        }
                        className="h-4 w-4 rounded accent-[var(--theme-primary)]"
                      />
                      Transparent background (best for menus, invoices &amp; headers)
                    </label>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-theme-text-primary">
                      <input
                        type="checkbox"
                        checked={Boolean(c.showBorder)}
                        onChange={(e) =>
                          updateConfig((prev) => ({
                            ...prev,
                            type: 'builtin',
                            customization: {
                              ...prev.customization,
                              showBorder: e.target.checked,
                            },
                          }))
                        }
                        className="h-4 w-4 rounded accent-[var(--theme-primary)]"
                      />
                      Decorative crest border
                    </label>

                    <div className="ml-auto flex items-center gap-1.5">
                      {[
                        { id: 'light', label: 'Light', Icon: Sun },
                        { id: 'dark', label: 'Dark', Icon: Moon },
                      ].map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateSettings({ variant: id })}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold transition cursor-pointer ${
                            logoSettings.variant === id
                              ? 'border-transparent bg-theme-primary text-theme-primary-foreground'
                              : 'border-theme-border bg-theme-surface text-theme-text-secondary'
                          }`}
                        >
                          <Icon size={12} />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Live Final Design Preview */}
              <div className="flex flex-col rounded-2xl border border-theme-border bg-theme-background p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-theme-text-primary">
                    Final Preview
                  </span>
                  <div className="inline-flex rounded-lg border border-theme-border bg-theme-surface p-0.5 text-[10px] font-bold">
                    {[
                      { id: 'light', label: 'Light' },
                      { id: 'dark', label: 'Dark' },
                      { id: 'transparent', label: 'Grid' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStudioBackdrop(opt.id)}
                        className={`rounded-md px-2 py-1 transition cursor-pointer ${
                          studioBackdrop === opt.id
                            ? 'bg-theme-primary text-theme-primary-foreground'
                            : 'text-theme-text-secondary hover:text-theme-text-primary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  style={studioBackdropStyle}
                  className="flex flex-1 min-h-[250px] items-center justify-center rounded-2xl border border-theme-border p-4 shadow-inner transition-colors"
                >
                  <div className="h-[224px] w-full max-w-[236px]">
                    <BuiltInLogoSvg
                      templateId={logoConfig.templateId}
                      cafeName={c.cafeName || cafeDisplayName || 'Café'}
                      tagline={c.tagline || ''}
                      initials={c.initials || deriveCafeInitials(cafeDisplayName || 'Café')}
                      backgroundColor={c.backgroundColor || '#FFFFFF'}
                      symbolColor={c.symbolColor || '#C89B3C'}
                      textColor={c.textColor || '#0F3D2E'}
                      typography={c.typography || 'serif'}
                      shape={logoSettings.shape}
                      transparentBg={Boolean(c.transparentBg)}
                      showBorder={Boolean(c.showBorder)}
                      letterSpacing={c.letterSpacing ?? 2}
                      zoom={logoSettings.zoom || 1}
                      variant="lockup"
                    />
                  </div>
                </div>

                <p className="mt-3 text-center text-[11px] text-theme-text-secondary">
                  {selectedTemplateMeta.name} ·{' '}
                  {c.transparentBg ? 'Transparent PNG/SVG ready' : 'Solid badge backing'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: UPLOAD YOUR OWN LOGO */}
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
                  PNG (transparent preserved), sanitized SVG, JPG/JPEG, or WEBP up to 5 MB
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
                <span className="flex items-center gap-1.5 text-xs font-bold text-theme-text-primary">
                  <Move size={13} className="text-theme-primary-text" />
                  Crop, Reposition &amp; Zoom (Transparency Preserved)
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
                      className="pointer-events-none max-h-36 max-w-[85%] object-contain transition-transform duration-75"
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
                    Upload a PNG, SVG, JPG, or WEBP file on the left to adjust crop, zoom, and framing.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live Multi-Panel Brand Preview Section */}
      <div ref={livePreviewRef} className="space-y-4 border-t border-theme-divider pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="flex items-center gap-2 font-display text-sm font-extrabold text-theme-text-primary">
              <Eye size={15} className="text-theme-primary-text" />
              Live Brand Preview Across Every Touchpoint
            </h4>
            <p className="text-xs text-theme-text-secondary">
              Inspect how your logo displays across Admin, POS, KDS, Customer Website, Login, Loading, Menus &amp; Receipts.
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
            style={{ backgroundColor: previewPalette.surface, borderColor: previewPalette.border, color: previewPalette.textPrimary }}
            className="rounded-2xl border p-3.5 space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">Admin Sidebar</div>
            <div className="flex items-center gap-2.5">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={40} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">{previewTenantObj.name}</div>
                <div className="text-[10px] opacity-70">Back Office</div>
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
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={40} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">{previewTenantObj.name} POS</div>
                <div className="text-[10px] opacity-70">Terminal Ready</div>
              </div>
            </div>
          </div>

          {/* 3. KDS Header */}
          <div
            style={{
              backgroundColor: previewPalette.sidebarBg,
              borderColor: previewPalette.sidebarBorder,
              color: previewPalette.sidebarText,
            }}
            className="rounded-2xl border p-3.5 space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">KDS Sidebar</div>
            <div className="flex items-center gap-2.5">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={40} />
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold">{previewTenantObj.name}</div>
                <div className="text-[10px] opacity-75">Kitchen Station</div>
              </div>
            </div>
          </div>

          {/* 4. Customer Website / Menu Header */}
          <div
            style={{ backgroundColor: previewPalette.surface, borderColor: previewPalette.border, color: previewPalette.textPrimary }}
            className="rounded-2xl border p-3.5 space-y-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">Customer Menu</div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={38} />
                <span className="truncate text-xs font-extrabold">{previewTenantObj.name}</span>
              </div>
              <span
                style={{ backgroundColor: previewPalette.primary, color: previewPalette.primaryForeground }}
                className="rounded-full px-2 py-0.5 text-[10px] font-bold"
              >
                Order
              </span>
            </div>
          </div>

          {/* 5. Landing Page Hero */}
          <div
            style={{ backgroundColor: previewPalette.background, borderColor: previewPalette.border, color: previewPalette.textPrimary }}
            className="rounded-2xl border p-3.5 text-center space-y-1.5"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-65">Landing Page</div>
            <div className="flex justify-center">
              <div className="h-20 w-24">
                {logoConfig.type === 'builtin' ? (
                  <BuiltInLogoSvg
                    templateId={logoConfig.templateId}
                    cafeName={c.cafeName || cafeDisplayName || 'Café'}
                    tagline={c.tagline || ''}
                    initials={c.initials || deriveCafeInitials(cafeDisplayName || 'Café')}
                    backgroundColor={c.backgroundColor || '#FFFFFF'}
                    symbolColor={c.symbolColor || '#C89B3C'}
                    textColor={c.textColor || '#0F3D2E'}
                    typography={c.typography || 'serif'}
                    shape={logoSettings.shape}
                    transparentBg={Boolean(c.transparentBg)}
                    showBorder={Boolean(c.showBorder)}
                    letterSpacing={c.letterSpacing ?? 2}
                    zoom={logoSettings.zoom || 1}
                    variant="lockup"
                  />
                ) : (
                  <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={64} />
                )}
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
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={46} />
            </div>
            <div className="truncate text-xs font-extrabold">{previewTenantObj.name} Sign In</div>
          </div>

          {/* 7. Loading Screen */}
          <div className="rounded-2xl border border-[#C6DFCF] bg-white p-3.5 text-center space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#2E8555]">
              Loading Screen
            </div>
            <div className="flex justify-center">
              <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={46} />
            </div>
            <div className="truncate text-[11px] font-bold text-[#0F3D2E]">Loading Back Office...</div>
          </div>

          {/* 8. Receipt / Tax Invoice Header */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-center space-y-1 text-slate-900">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Invoice &amp; Receipt</div>
            <div className="flex justify-center">
              <div className="h-16 w-20">
                {logoConfig.type === 'builtin' ? (
                  <BuiltInLogoSvg
                    templateId={logoConfig.templateId}
                    cafeName={c.cafeName || cafeDisplayName || 'Café'}
                    tagline=""
                    initials={c.initials || deriveCafeInitials(cafeDisplayName || 'Café')}
                    backgroundColor="#FFFFFF"
                    symbolColor={c.symbolColor || '#C89B3C'}
                    textColor={c.textColor || '#0F3D2E'}
                    typography={c.typography || 'serif'}
                    shape={logoSettings.shape}
                    transparentBg
                    showBorder={false}
                    letterSpacing={c.letterSpacing ?? 2}
                    zoom={logoSettings.zoom || 1}
                    variant="lockup"
                  />
                ) : (
                  <CafeLogo tenant={previewTenantObj} logoConfig={logoConfig} logoSettings={logoSettings} size={48} />
                )}
              </div>
            </div>
            <div className="truncate font-mono text-[10px] font-bold tracking-wider text-slate-600">
              TAX INVOICE · #INV-1042
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
