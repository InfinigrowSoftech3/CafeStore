import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyThemeToDocument,
  getAccessToken,
  readCachedBranding,
  subscribeOrderSocket,
  writeCachedBranding,
} from '@cafe/shared';
import api from '../services/api';
import { env } from '../config/env';
import { useAuth } from './AuthContext';

const Context = createContext(null);
const fallback = {
  name: 'Café',
  logoUrl: '',
  tagline: '',
  primaryColor: '#075B43',
  accentColor: '#D6AE63',
  theme: 'emerald',
  appearance: 'light',
  branding: {
    cafeDisplayName: 'Café',
    logo: '',
    logoConfig: {
      type: 'builtin',
      imageUrl: '',
      format: '',
      templateId: 'classic-coffee-cup',
      customization: {
        cafeName: 'Café',
        initials: 'C',
        backgroundColor: '#075B43',
        symbolColor: '#FFFFFF',
        textColor: '#FFFFFF',
        typography: 'display',
        customColors: false,
      },
    },
    logoSettings: {
      shape: 'square',
      variant: 'light',
      backgroundColor: '#FFFFFF',
      symbolColor: '#075B43',
      textColor: '#17251F',
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    },
    tagline: '',
    primaryColor: '#075B43',
    theme: 'emerald',
    appearance: 'light',
  },
};

const getInitialCacheKey = () => {
  if (typeof window === 'undefined') return 'default';
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('tenant') ||
    params.get('cafe') ||
    params.get('slug') ||
    localStorage.getItem('admin:lastTenantId') ||
    'default'
  );
};

export const applyTenantThemeVariables = (primaryColor = '#075B43', accentColor = '#D6AE63', theme = 'emerald', appearance = 'light') => {
  applyThemeToDocument({
    theme,
    appearance,
    primaryColor,
    accentColor,
  });
};

export function TenantProvider({ children }) {
  const { user } = useAuth();
  const [tenant, setTenant] = useState(() => {
    const cached = readCachedBranding(getInitialCacheKey());
    if (cached) {
      applyThemeToDocument(cached);
      return {
        ...fallback,
        name: cached.cafeDisplayName || fallback.name,
        logoUrl: cached.logo || '',
        tagline: cached.tagline || '',
        primaryColor: cached.primaryColor || fallback.primaryColor,
        theme: cached.theme || 'emerald',
        appearance: cached.appearance || 'light',
        branding: cached,
      };
    }
    applyThemeToDocument(fallback.branding);
    return fallback;
  });
  const [previewBranding, setPreviewBranding] = useState(null);
  const [tenantError, setTenantError] = useState(null);
  const [tenantLoading, setTenantLoading] = useState(false);

  const commitTenantBranding = useCallback((nextTenantOrBranding) => {
    setTenant((prev) => {
      const nextBranding = nextTenantOrBranding?.branding
        ? { ...prev.branding, ...nextTenantOrBranding.branding }
        : {
            ...prev.branding,
            ...(nextTenantOrBranding?.cafeDisplayName !== undefined ? { cafeDisplayName: nextTenantOrBranding.cafeDisplayName } : {}),
            ...(nextTenantOrBranding?.name !== undefined ? { cafeDisplayName: nextTenantOrBranding.name } : {}),
            ...(nextTenantOrBranding?.logo !== undefined ? { logo: nextTenantOrBranding.logo } : {}),
            ...(nextTenantOrBranding?.logoUrl !== undefined ? { logo: nextTenantOrBranding.logoUrl } : {}),
            ...(nextTenantOrBranding?.logoConfig !== undefined ? { logoConfig: nextTenantOrBranding.logoConfig } : {}),
            ...(nextTenantOrBranding?.logoSettings !== undefined ? { logoSettings: nextTenantOrBranding.logoSettings } : {}),
            ...(nextTenantOrBranding?.hasPreviousLogo !== undefined ? { hasPreviousLogo: nextTenantOrBranding.hasPreviousLogo } : {}),
            ...(nextTenantOrBranding?.tagline !== undefined ? { tagline: nextTenantOrBranding.tagline } : {}),
            ...(nextTenantOrBranding?.theme !== undefined ? { theme: nextTenantOrBranding.theme } : {}),
            ...(nextTenantOrBranding?.appearance !== undefined ? { appearance: nextTenantOrBranding.appearance } : {}),
            ...(nextTenantOrBranding?.primaryColor !== undefined ? { primaryColor: nextTenantOrBranding.primaryColor } : {}),
          };
      const merged = {
        ...prev,
        ...nextTenantOrBranding,
        name: nextBranding.cafeDisplayName || nextTenantOrBranding?.name || prev.name,
        logoUrl: nextBranding.logo !== undefined ? nextBranding.logo : prev.logoUrl,
        tagline: nextBranding.tagline !== undefined ? nextBranding.tagline : prev.tagline,
        primaryColor: nextBranding.primaryColor || prev.primaryColor,
        theme: nextBranding.theme || 'emerald',
        appearance: nextBranding.appearance || 'light',
        branding: nextBranding,
      };
      applyThemeToDocument(nextBranding);
      const id = merged.id || merged._id || user?.tenantId;
      if (id) {
        try {
          localStorage.setItem('admin:lastTenantId', String(id));
        } catch { /* ignore */ }
        writeCachedBranding(id, nextBranding);
      }
      return merged;
    });
    setPreviewBranding(null);
  }, [user?.tenantId]);

  const setBrandingPreview = useCallback((patch) => {
    setPreviewBranding((prev) => {
      const base = prev || tenant.branding || fallback.branding;
      const next = { ...base, ...patch };
      applyThemeToDocument(next);
      return next;
    });
  }, [tenant.branding]);

  const clearBrandingPreview = useCallback(() => {
    setPreviewBranding(null);
    applyThemeToDocument(tenant.branding || fallback.branding);
  }, [tenant.branding]);

  // Backward-compatible setBranding alias (commits locally + applies variables)
  const setBranding = useCallback((newBranding) => {
    commitTenantBranding(newBranding);
  }, [commitTenantBranding]);

  // 1. Immediately reflect tenant branding from authenticated user session
  useEffect(() => {
    if (user?.tenant) {
      commitTenantBranding({
        ...user.tenant,
        name: user.tenant.name || user.tenantName || 'Café',
      });
      document.title = `${user.tenant.name || user.tenantName} · Admin`;
    } else if (user?.tenantName && user.tenantName !== 'Café') {
      commitTenantBranding({ name: user.tenantName });
      document.title = `${user.tenantName} · Admin`;
    }
  }, [user?.tenant, user?.tenantName, commitTenantBranding]);

  // 2. Fetch /tenant/public or authenticated /cafes/current/branding
  useEffect(() => {
    let active = true;
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const identifier = user?.tenantId || urlParams?.get('tenant') || urlParams?.get('cafe') || urlParams?.get('slug');
    if (!identifier || String(identifier).startsWith('demo')) {
      setTenantLoading(false);
      return;
    }

    setTenantLoading(true);
    const requestPromise = user?.tenantId
      ? api.get('/cafes/current/branding').then(({ data }) => data?.tenant).catch(() =>
          api.get(`/tenant/public?tenant=${encodeURIComponent(identifier)}`).then(({ data }) => data?.tenant)
        )
      : api.get(`/tenant/public?tenant=${encodeURIComponent(identifier)}`).then(({ data }) => data?.tenant);

    requestPromise
      .then((t) => {
        if (!active || !t) return;
        commitTenantBranding(t);
        setTenantError(null);
        const displayName = t.name || user?.tenantName || 'Café';
        document.title = `${displayName} · Admin`;
      })
      .catch((error) => {
        if (!active) return;
        if (user?.tenant || (user?.tenantName && user.tenantName !== 'Café')) return;
        const status = error.response?.status || error.status;
        const message = (typeof error.response?.data?.error === 'string' ? error.response.data.error : error.response?.data?.error?.message) || error.message || 'Café not found.';
        if (status === 423) {
          setTenantError({ status: 423, title: 'Café Account Suspended', message });
        } else if (status === 404 || status >= 500) {
          commitTenantBranding(fallback);
          setTenantError(null);
        }
      })
      .finally(() => {
        if (active) setTenantLoading(false);
      });

    return () => { active = false; };
  }, [user?.tenantId, commitTenantBranding]);

  // 3. Real-time Socket.IO listener for cafe:branding_updated
  useEffect(() => {
    if (!user?.tenantId) return undefined;
    const ctrl = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      terminal: 'pos',
      onBrandingUpdated: (brandingPayload) => {
        if (brandingPayload) {
          commitTenantBranding({ branding: brandingPayload });
        }
      },
    });
    return () => ctrl.close();
  }, [user?.tenantId, commitTenantBranding]);

  if (tenantError) {
    return (
      <main id="admin-tenant-error" role="main" className="flex min-h-screen flex-col items-center justify-center bg-stone-900 px-6 text-center text-stone-100">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-2xl text-amber-400">
          ⚠️
        </div>
        <h1 className="font-serif text-2xl font-bold">{tenantError.title}</h1>
        <p className="mt-2 max-w-sm text-sm text-stone-400">{tenantError.message}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 rounded-full bg-amber-500 px-5 py-2 text-xs font-semibold text-stone-900 transition hover:bg-amber-400"
        >
          Reload
        </button>
      </main>
    );
  }

  const effectiveBranding = previewBranding || tenant.branding || fallback.branding;
  const value = {
    ...tenant,
    name: effectiveBranding.cafeDisplayName || tenant.name,
    logoUrl: effectiveBranding.logo !== undefined ? effectiveBranding.logo : tenant.logoUrl,
    tagline: effectiveBranding.tagline !== undefined ? effectiveBranding.tagline : tenant.tagline,
    theme: effectiveBranding.theme || tenant.theme || 'emerald',
    appearance: effectiveBranding.appearance || tenant.appearance || 'light',
    primaryColor: effectiveBranding.primaryColor || tenant.primaryColor,
    branding: effectiveBranding,
    savedBranding: tenant.branding || fallback.branding,
    isPreviewing: Boolean(previewBranding),
    currency: tenant?.currency || tenant?.settings?.currency || '₹',
    tenantLoading,
    setBranding,
    commitTenantBranding,
    setBrandingPreview,
    clearBrandingPreview,
  };

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export const useTenant = () => useContext(Context) || { ...fallback, currency: '₹', tenantLoading: false };
