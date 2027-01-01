import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  applyThemeToDocument,
  broadcastBrandingUpdate,
  getAccessToken,
  readCachedBranding,
  subscribeBrandingBroadcast,
  subscribeOrderSocket,
  writeCachedBranding,
} from '@cafe/shared';
import api from '../services/api';
import { env } from '../config/env';
import { useAuth } from './AuthContext';

const Context = createContext(null);
const fallback = {
  id: '',
  slug: '',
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

export const applyTenantThemeVariables = (primaryColor = '#075B43', accentColor = '#D6AE63', theme = 'emerald', appearance = 'light') => {
  applyThemeToDocument({
    theme,
    appearance,
    primaryColor,
    accentColor,
  });
};

export function TenantProvider({ children }) {
  const { user, loading: authLoading, logout } = useAuth();
  const [tenant, setTenant] = useState(() => {
    applyThemeToDocument(fallback.branding);
    return fallback;
  });
  const [previewBranding, setPreviewBranding] = useState(null);
  const [tenantError, setTenantError] = useState(null);
  const [tenantLoading, setTenantLoading] = useState(false);
  const savedBrandingRef = useRef(fallback.branding);
  const isPreviewingRef = useRef(false);

  const commitTenantBranding = useCallback((nextTenantOrBranding, { broadcast = false } = {}) => {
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
      savedBrandingRef.current = nextBranding;
      isPreviewingRef.current = false;
      applyThemeToDocument(nextBranding);
      const id = merged.id || merged._id || user?.tenantId;
      if (id && user?.id) {
        writeCachedBranding(id, nextBranding, user.id);
      }
      if (broadcast && id) {
        broadcastBrandingUpdate(id, nextBranding);
      }
      return merged;
    });
    isPreviewingRef.current = false;
    setPreviewBranding(null);
  }, [user?.id, user?.tenantId]);

  const setBrandingPreview = useCallback((patch) => {
    isPreviewingRef.current = true;
    setPreviewBranding((prev) => {
      const base = prev || savedBrandingRef.current || fallback.branding;
      const next = { ...base, ...patch };
      applyThemeToDocument(next);
      return next;
    });
  }, []);

  const clearBrandingPreview = useCallback(() => {
    if (!isPreviewingRef.current) return;
    isPreviewingRef.current = false;
    setPreviewBranding(null);
    applyThemeToDocument(savedBrandingRef.current || fallback.branding);
  }, []);

  const setBranding = useCallback((newBranding) => {
    commitTenantBranding(newBranding);
  }, [commitTenantBranding]);

  // 1. Reset state cleanly on logout or account switch, or hydrate scoped session cache
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      savedBrandingRef.current = fallback.branding;
      isPreviewingRef.current = false;
      setTenant(fallback);
      setPreviewBranding(null);
      setTenantError(null);
      setTenantLoading(false);
      applyThemeToDocument(fallback.branding);
      if (typeof document !== 'undefined') {
        document.title = 'Café Admin · Sign In';
      }
      return;
    }

    if (!user.tenantId) {
      savedBrandingRef.current = fallback.branding;
      isPreviewingRef.current = false;
      setTenant(fallback);
      setPreviewBranding(null);
      setTenantLoading(false);
      setTenantError({
        status: 403,
        isNoCafe: true,
        title: 'No Café Membership Found',
        message: 'Your account is not associated with any café. Please register a café or contact support.',
      });
      return;
    }

    const cached = readCachedBranding(user.tenantId, user.id);
    if (user.tenant) {
      const displayName = user.tenant.name || user.tenantName || 'Café';
      commitTenantBranding({
        ...user.tenant,
        name: displayName,
      });
      setTenantError(null);
      if (typeof document !== 'undefined') {
        document.title = `${displayName} Admin`;
      }
    } else if (cached) {
      commitTenantBranding({ id: user.tenantId, branding: cached, name: cached.cafeDisplayName || 'Café' });
      setTenantError(null);
    } else {
      setTenant(fallback);
      applyThemeToDocument(fallback.branding);
    }
  }, [authLoading, user, commitTenantBranding]);

  // 2. Fetch authoritative authenticated café branding from /cafes/current/branding (or explicit public slug when unauthenticated)
  useEffect(() => {
    if (authLoading) return undefined;
    let active = true;

    if (user) {
      if (!user.tenantId) return undefined;
      setTenantLoading(true);
      api
        .get('/cafes/current/branding', { headers: { 'Cache-Control': 'no-cache' } })
        .then(({ data }) => {
          if (!active) return;
          const t = data?.tenant;
          if (!t) {
            throw new Error('Unable to load your cafe information. Please refresh or contact support.');
          }
          commitTenantBranding(t);
          setTenantError(null);
          const displayName = t.name || user?.tenantName || 'Café';
          if (typeof document !== 'undefined') {
            document.title = `${displayName} Admin`;
          }
        })
        .catch((error) => {
          if (!active) return;
          const status = error.response?.status || error.status;
          const rawMsg =
            (typeof error.response?.data?.error === 'string'
              ? error.response.data.error
              : error.response?.data?.error?.message) || error.message;
          if (status === 423) {
            setTenantError({ status: 423, title: 'Café Account Suspended', message: rawMsg || 'This café account is suspended.' });
            return;
          }
          if (!user?.tenant) {
            setTenantError({
              status: status || 500,
              title: 'Unable to Load Café',
              message: 'Unable to load your cafe information. Please refresh or contact support.',
            });
          }
        })
        .finally(() => {
          if (active) setTenantLoading(false);
        });

      return () => {
        active = false;
      };
    }

    // Unauthenticated route: ONLY resolve if URL explicitly identifies a café slug/tenant
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const identifier = urlParams?.get('tenant') || urlParams?.get('cafe') || urlParams?.get('slug');
    if (!identifier || String(identifier).startsWith('demo')) {
      setTenantLoading(false);
      return undefined;
    }

    setTenantLoading(true);
    api
      .get(`/tenant/public?tenant=${encodeURIComponent(identifier)}`)
      .then(({ data }) => {
        if (!active || !data?.tenant) return;
        commitTenantBranding(data.tenant);
        setTenantError(null);
        if (typeof document !== 'undefined') {
          document.title = `${data.tenant.name || 'Café'} Admin`;
        }
      })
      .catch(() => {
        if (active) {
          setTenant(fallback);
          applyThemeToDocument(fallback.branding);
        }
      })
      .finally(() => {
        if (active) setTenantLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user?.id, user?.tenantId, commitTenantBranding]);

  // 3. Real-time Socket.IO & BroadcastChannel listeners for multi-tab / multi-panel sync
  useEffect(() => {
    if (!user?.tenantId) return undefined;
    const ctrl = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      terminal: 'admin',
      onBrandingUpdated: (brandingPayload) => {
        if (brandingPayload) {
          commitTenantBranding({ branding: brandingPayload });
        }
      },
    });
    const unsubBroadcast = subscribeBrandingBroadcast(user.tenantId, (brandingPayload) => {
      if (brandingPayload) {
        commitTenantBranding({ branding: brandingPayload });
      }
    });
    return () => {
      ctrl.close();
      unsubBroadcast();
    };
  }, [user?.tenantId, commitTenantBranding]);

  if (tenantError) {
    return (
      <main id="admin-tenant-error" role="main" className="flex min-h-screen flex-col items-center justify-center bg-[#091512] px-6 text-center text-stone-100">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-2xl text-amber-400">
          ⚠️
        </div>
        <h1 className="font-display text-2xl font-bold">{tenantError.title}</h1>
        <p className="mt-2 max-w-md text-sm text-stone-300">{tenantError.message}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {tenantError.isNoCafe && (
            <a
              href="/signup"
              className="rounded-full bg-[#075B43] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#064A37]"
            >
              Register a Café
            </a>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-amber-500 px-5 py-2.5 text-xs font-semibold text-stone-900 transition hover:bg-amber-400 cursor-pointer"
          >
            Refresh
          </button>
          {user && (
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-full border border-stone-600 px-5 py-2.5 text-xs font-semibold text-stone-200 transition hover:bg-stone-800 cursor-pointer"
            >
              Sign Out
            </button>
          )}
        </div>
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
