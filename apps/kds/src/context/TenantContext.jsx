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
  },
  settings: { taxRate: 5, currency: '₹' },
};

const getInitialCacheKey = () => {
  if (typeof window === 'undefined') return 'default';
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('tenant') ||
    params.get('cafe') ||
    params.get('slug') ||
    localStorage.getItem('kds:lastTenantId') ||
    'default'
  );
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
        theme: cached.theme || 'emerald',
        appearance: cached.appearance || 'light',
        primaryColor: cached.primaryColor || fallback.primaryColor,
        branding: cached,
      };
    }
    applyThemeToDocument(fallback.branding);
    return fallback;
  });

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
      if (tid) {
        try {
          localStorage.setItem('kds:lastTenantId', String(tid));
        } catch { /* ignore */ }
        writeCachedBranding(tid, nextBranding);
      }
      if (merged.name && merged.name !== 'Café') {
        document.title = `${merged.name} · Kitchen Display`;
      }
      return merged;
    });
  }, [user?.tenantId]);

  useEffect(() => {
    if (user?.tenant) {
      applyAndStoreTenant({
        ...user.tenant,
        name: user.tenant.name || user.tenantName || 'Café',
      });
    } else if (user?.tenantName && user.tenantName !== 'Café') {
      applyAndStoreTenant({ name: user.tenantName });
    }
  }, [user?.tenant, user?.tenantName, applyAndStoreTenant]);

  useEffect(() => {
    let active = true;
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const identifier = user?.tenantId || urlParams?.get('tenant') || urlParams?.get('cafe') || urlParams?.get('slug');
    if (!identifier || String(identifier).startsWith('demo')) return undefined;

    const req = user?.tenantId
      ? api.get('/cafes/current/branding').then(({ data }) => data?.tenant).catch(() =>
          api.get(`/tenant/public?tenant=${encodeURIComponent(identifier)}`).then(({ data }) => data?.tenant)
        )
      : api.get(`/tenant/public?tenant=${encodeURIComponent(identifier)}`).then(({ data }) => data?.tenant);

    req
      .then((t) => {
        if (active && t) applyAndStoreTenant(t);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user?.tenantId, applyAndStoreTenant]);

  // Real-time branding & theme synchronization via Socket.IO
  useEffect(() => {
    if (!user?.tenantId) return undefined;
    const ctrl = subscribeOrderSocket({
      baseUrl: env.apiUrl,
      getAccessToken,
      terminal: 'kds',
      onBrandingUpdated: (brandingPayload) => {
        if (brandingPayload) {
          applyAndStoreTenant({ branding: brandingPayload });
        }
      },
    });
    return () => ctrl.close();
  }, [user?.tenantId, applyAndStoreTenant]);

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
