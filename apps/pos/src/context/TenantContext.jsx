import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyThemeToDocument,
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
  currency: '₹',
  logoUrl: '',
  tagline: '',
  theme: 'emerald',
  appearance: 'light',
  primaryColor: '#075B43',
  branding: {
    cafeDisplayName: 'Café',
    logo: '',
    logoConfig: null,
    logoSettings: null,
    tagline: '',
    theme: 'emerald',
    appearance: 'light',
    primaryColor: '#075B43',
    useCustomPrimary: false,
  },
  settings: { taxRate: 5, currency: '₹' },
};

export function TenantProvider({ children }) {
  const { user, loading: authLoading, logout } = useAuth();
  const [tenant, setTenant] = useState(() => {
    applyThemeToDocument(fallback.branding);
    return fallback;
  });
  const [tenantError, setTenantError] = useState(null);

  const applyAndStoreTenant = useCallback((incoming) => {
    if (!incoming) return;
    setTenant((prev) => {
      const nextBranding = incoming.branding
        ? { ...prev.branding, ...incoming.branding }
        : {
            ...prev.branding,
            ...(incoming.name ? { cafeDisplayName: incoming.name } : {}),
            ...(incoming.logoUrl !== undefined ? { logo: incoming.logoUrl } : {}),
            ...(incoming.logoConfig !== undefined ? { logoConfig: incoming.logoConfig } : {}),
            ...(incoming.logoSettings !== undefined ? { logoSettings: incoming.logoSettings } : {}),
            ...(incoming.tagline !== undefined ? { tagline: incoming.tagline } : {}),
            ...(incoming.theme ? { theme: incoming.theme } : {}),
            ...(incoming.appearance ? { appearance: incoming.appearance } : {}),
            ...(incoming.primaryColor ? { primaryColor: incoming.primaryColor } : {}),
            ...(incoming.useCustomPrimary !== undefined ? { useCustomPrimary: incoming.useCustomPrimary } : {}),
          };
      const merged = {
        ...prev,
        ...incoming,
        name: nextBranding.cafeDisplayName || incoming.name || prev.name,
        logoUrl: nextBranding.logo !== undefined ? nextBranding.logo : prev.logoUrl,
        tagline: nextBranding.tagline !== undefined ? nextBranding.tagline : prev.tagline,
        theme: nextBranding.theme || prev.theme || 'emerald',
        appearance: nextBranding.appearance || prev.appearance || 'light',
        primaryColor: nextBranding.primaryColor || prev.primaryColor,
        branding: nextBranding,
      };
      applyThemeToDocument(nextBranding);
      const tid = merged.id || merged._id || user?.tenantId;
      if (tid && user?.id) {
        writeCachedBranding(tid, nextBranding, user.id);
      }
      if (merged.name && merged.name !== 'Café') {
        document.title = `${merged.name} · POS`;
      }
      return merged;
    });
  }, [user?.id, user?.tenantId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setTenant(fallback);
      setTenantError(null);
      applyThemeToDocument(fallback.branding);
      if (typeof document !== 'undefined') {
        document.title = 'Café POS · Sign In';
      }
      return;
    }

    if (!user.tenantId) {
      setTenant(fallback);
      setTenantError({
        title: 'No Café Membership Found',
        message: 'Your account is not associated with any café. Please contact support.',
      });
      return;
    }

    const cached = readCachedBranding(user.tenantId, user.id);
    if (user.tenant) {
      applyAndStoreTenant({
        ...user.tenant,
        name: user.tenant.name || user.tenantName || 'Café',
      });
      setTenantError(null);
    } else if (cached) {
      applyAndStoreTenant({ id: user.tenantId, branding: cached, name: cached.cafeDisplayName || 'Café' });
      setTenantError(null);
    } else {
      setTenant(fallback);
      applyThemeToDocument(fallback.branding);
    }
  }, [authLoading, user, applyAndStoreTenant]);

  useEffect(() => {
    if (authLoading) return undefined;
    let active = true;

    if (user) {
      if (!user.tenantId) return undefined;
      api
        .get('/cafes/current/branding', { headers: { 'Cache-Control': 'no-cache' } })
        .then(({ data }) => {
          if (!active) return;
          const t = data?.tenant;
          if (!t) throw new Error('Unable to load your cafe information. Please refresh or contact support.');
          applyAndStoreTenant(t);
          setTenantError(null);
        })
        .catch((error) => {
          if (!active || user?.tenant) return;
          const status = error.response?.status || error.status;
          setTenantError({
            title: status === 423 ? 'Café Account Suspended' : 'Unable to Load Café',
            message: status === 423
              ? 'This café account is suspended.'
              : 'Unable to load your cafe information. Please refresh or contact support.',
          });
        });
      return () => { active = false; };
    }

    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const identifier = urlParams?.get('tenant') || urlParams?.get('cafe') || urlParams?.get('slug');
    if (!identifier || String(identifier).startsWith('demo')) return undefined;

    api
      .get(`/tenant/public?tenant=${encodeURIComponent(identifier)}`)
      .then(({ data }) => {
        if (active && data?.tenant) applyAndStoreTenant(data.tenant);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [authLoading, user?.id, user?.tenantId, applyAndStoreTenant]);

  // Real-time branding & theme synchronization via Socket.IO & BroadcastChannel
  useEffect(() => {
    if (!user?.tenantId) return undefined;
    const ctrl = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      terminal: 'pos',
      onBrandingUpdated: (brandingPayload) => {
        if (brandingPayload) {
          applyAndStoreTenant({ branding: brandingPayload });
        }
      },
    });
    const unsubBroadcast = subscribeBrandingBroadcast(user.tenantId, (brandingPayload) => {
      if (brandingPayload) {
        applyAndStoreTenant({ branding: brandingPayload });
      }
    });

    // Revalidate branding when tab regains focus so cross-origin Admin logo changes always propagate
    let lastSyncAt = Date.now();
    const refreshBranding = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastSyncAt < 2500) return;
      lastSyncAt = Date.now();
      api
        .get('/cafes/current/branding', { headers: { 'Cache-Control': 'no-cache' } })
        .then(({ data }) => {
          if (data?.tenant) applyAndStoreTenant(data.tenant);
        })
        .catch(() => {});
    };
    window.addEventListener('focus', refreshBranding);
    document.addEventListener('visibilitychange', refreshBranding);

    return () => {
      ctrl.close();
      unsubBroadcast();
      window.removeEventListener('focus', refreshBranding);
      document.removeEventListener('visibilitychange', refreshBranding);
    };
  }, [user?.tenantId, applyAndStoreTenant]);

  if (tenantError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--theme-background,#F5F8F5)] px-6 text-center text-[var(--theme-text-primary,#17251F)]">
        <h1 className="font-display text-2xl font-bold">{tenantError.title}</h1>
        <p className="mt-2 max-w-md text-sm text-[var(--theme-text-secondary,#4B5E55)]">{tenantError.message}</p>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => window.location.reload()} className="rounded-full bg-[var(--theme-primary,#075B43)] px-5 py-2 text-xs font-semibold text-[var(--theme-primary-foreground,#FFFFFF)] hover:bg-[var(--theme-primary-hover,#064A37)] transition cursor-pointer">
            Refresh
          </button>
          {user && (
            <button type="button" onClick={() => logout()} className="rounded-full border border-[var(--theme-border,#D7E3DC)] bg-[var(--theme-surface,#FFFFFF)] px-5 py-2 text-xs font-semibold text-[var(--theme-text-primary,#17251F)] hover:bg-[var(--theme-hover-bg,#EEF4F0)] transition cursor-pointer">
              Sign Out
            </button>
          )}
        </div>
      </main>
    );
  }

  const value = {
    ...tenant,
    currency: tenant?.currency || tenant?.settings?.currency || '₹',
  };

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useTenant() {
  const context = useContext(Context);
  return context || fallback;
}
