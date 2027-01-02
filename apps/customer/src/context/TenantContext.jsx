import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  applyThemeToDocument,
  readCachedBranding,
  subscribeBrandingBroadcast,
  subscribeOrderSocket,
  writeCachedBranding,
} from '@cafe/shared';
import api from '../services/api';
import useCartStore from './cartStore';
import { TenantNotFoundScreen, TenantSuspendedScreen } from '../components/ui/TenantErrorState';
import CustomerLoadingScreen from '../components/ui/CustomerLoadingScreen';
import {
  getResolvedTenantSlug,
  setCustomerSessionItem,
  cleanupPreviousTenantStorage,
} from '../utils/tenantHelper';
import { clearClientCache } from '../utils/menuCache';

const TenantContext = createContext(null);
const fallback = {
  name: 'Café',
  currency: 'INR',
  taxRate: 5,
  primaryColor: '#075B43',
  accentColor: '#D6AE63',
  theme: 'emerald',
  appearance: 'light',
  logoUrl: '',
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
};

export function TenantProvider({ children }) {
  const [tenant, setTenant] = useState(() => {
    if (typeof window !== 'undefined') {
      const slugHint =
        new URLSearchParams(window.location.search).get('cafe') ||
        new URLSearchParams(window.location.search).get('cafeSlug') ||
        getResolvedTenantSlug();
      const cached = slugHint ? readCachedBranding(slugHint) : null;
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
    }
    return fallback;
  });
  const [tenantState, setTenantState] = useState({ status: 'loading', message: '' });
  const [currentSearch, setCurrentSearch] = useState(() => (typeof window !== 'undefined' ? window.location.search : ''));

  // Reactive URL search param detection (e.g. back/forward navigation or URL updates)
  useEffect(() => {
    const onLocationChange = () => {
      setCurrentSearch(window.location.search);
    };

    window.addEventListener('popstate', onLocationChange);
    // Listen for custom pushstate/replacestate if used
    window.addEventListener('urlchange', onLocationChange);

    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('urlchange', onLocationChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token') || params.get('tableToken');
    const cafeSlug = params.get('cafeSlug') || params.get('cafe') || params.get('cafeId') || params.get('tenant') || params.get('slug');
    const tableSlug = params.get('tableSlug') || params.get('table') || params.get('tableId');

    // Strict single source of truth:
    // If no token and no slug in query, check if a multi-tenant subdomain exists
    const resolvedSlug = cafeSlug || getResolvedTenantSlug();

    setTenantState({ status: 'loading', message: '' });

    const resolveEndpoint = async () => {
      // 1. If token is present, attempt QR resolve directly. NEVER fall back on failure.
      if (token) {
        return api.get('/public/cafes/resolve', {
          params: {
            token,
            ...(cafeSlug && { cafeSlug }),
            ...(tableSlug && { tableSlug }),
          },
        });
      }

      // 2. If cafeSlug (or resolvedSlug) and tableSlug exist, resolve by table and cafe
      if (resolvedSlug && tableSlug) {
        return api.get('/public/cafes/resolve', {
          params: { cafeSlug: resolvedSlug, tableSlug },
        });
      }

      // 3. Try resolving by cafe slug alone (URL parameter or verified subdomain)
      if (resolvedSlug) {
        return api.get(`/public/cafes/${encodeURIComponent(resolvedSlug)}`);
      }

      // 4. No tenant context: throw 404 (NEVER fall back to /public/cafes/default!)
      const notFoundErr = new Error('Cafe not found. Please scan your table QR code or check the URL.');
      notFoundErr.status = 404;
      notFoundErr.code = 'CAFE_NOT_FOUND';
      throw notFoundErr;
    };

    resolveEndpoint()
      .then(({ data }) => {
        if (!active) return;
        const cafeData = data.data?.cafe || data.data || data.tenant;
        const tableData = data.data?.table;
        const qrData = data.data?.qr;

        if (!cafeData) {
          setTenantState({
            status: 'not_found',
            message: 'Cafe not found. Please scan your table QR code or check the URL.',
          });
          return;
        }

        // Clean up previous cafe storage when switching tenants
        clearClientCache();
        cleanupPreviousTenantStorage(cafeData.slug);

        // Namespace and isolate cart store by cafe slug
        const cartState = useCartStore.getState?.();
        if (cartState) {
          const currentCartSlug = cartState.currentSlug;
          if (currentCartSlug && currentCartSlug.toLowerCase() !== cafeData.slug.toLowerCase()) {
            cartState.resetTable?.();
            cartState.clearCart?.();
            useCartStore.setState({ items: [], currentSlug: cafeData.slug, tableNumber: null, tableToken: null });
          } else {
            useCartStore.setState({ currentSlug: cafeData.slug });
          }
        }

        const brandingObj = {
          theme: cafeData.branding?.theme || cafeData.theme || 'emerald',
          appearance: cafeData.branding?.appearance || cafeData.appearance || 'light',
          cafeDisplayName: cafeData.branding?.cafeDisplayName || cafeData.name,
          logo: cafeData.branding?.logo || cafeData.logoUrl || cafeData.logo || cafeData.settings?.logoUrl || '',
          logoConfig: cafeData.branding?.logoConfig || cafeData.logoConfig || null,
          logoSettings: cafeData.branding?.logoSettings || cafeData.logoSettings || null,
          tagline: cafeData.branding?.tagline || cafeData.description || cafeData.settings?.tagline || '',
          primaryColor: cafeData.branding?.primaryColor || cafeData.settings?.primaryColor || '#075B43',
          useCustomPrimary: cafeData.branding?.useCustomPrimary,
          accentColor: cafeData.branding?.accentColor || cafeData.settings?.accentColor || '#D6AE63',
        };

        const normalizedTenant = {
          id: cafeData.id || cafeData._id,
          name: brandingObj.cafeDisplayName || cafeData.name,
          slug: cafeData.slug,
          logo: brandingObj.logo,
          logoUrl: brandingObj.logo,
          tagline: brandingObj.tagline,
          primaryColor: brandingObj.primaryColor,
          accentColor: brandingObj.accentColor,
          theme: brandingObj.theme,
          appearance: brandingObj.appearance,
          branding: brandingObj,
          currency: cafeData.settings?.currency || 'INR',
          taxRate: cafeData.settings?.taxRate ?? 5,
          address: cafeData.settings?.address || '',
          contactPhone: cafeData.settings?.contactPhone || '',
          contactEmail: cafeData.settings?.contactEmail || '',
          openingHours: cafeData.settings?.openingHours || {},
        };

        setTenant(normalizedTenant);
        applyThemeToDocument(brandingObj);
        if (cafeData.slug) {
          writeCachedBranding(cafeData.slug, brandingObj);
        }

        // Store active tenant in tab-scoped sessionStorage so page reloads / in-tab nav retain cafe context
        if (cafeData.slug) {
          sessionStorage.setItem('active_cafe_slug', cafeData.slug);
          sessionStorage.setItem('active_tenant_id', String(cafeData.id || cafeData._id));
        }

        const effectiveToken = qrData?.token || token;
        if (effectiveToken) {
          sessionStorage.setItem('active_table_token', effectiveToken);
        }

        // Store table info under customer namespaced keys
        if (tableData) {
          setCustomerSessionItem(cafeData.slug, 'table_number', tableData.number);
          setCustomerSessionItem(cafeData.slug, 'table_id', tableData.id);
          if (effectiveToken) {
            setCustomerSessionItem(cafeData.slug, 'table_token', effectiveToken);
          }
        } else if (tableSlug) {
          const numMatch = String(tableSlug).match(/\d+/);
          if (numMatch) {
            setCustomerSessionItem(cafeData.slug, 'table_number', Number(numMatch[0]));
          }
        }

        setTenantState({ status: 'active', message: '' });
        document.title = `${normalizedTenant.name} | Order Online`;
      })
      .catch((error) => {
        if (!active) return;
        clearClientCache();
        try {
          sessionStorage.removeItem('active_cafe_slug');
          sessionStorage.removeItem('active_tenant_id');
          sessionStorage.removeItem('active_table_token');
          localStorage.removeItem('active_cafe_slug');
          localStorage.removeItem('active_tenant_id');
          localStorage.removeItem('active_table_token');
        } catch { /* ignore storage errors */ }

        const statusCode = error.response?.status || error.status;
        const errObj = error.response?.data?.error;
        const errorCode = typeof errObj === 'object' ? errObj?.code : error.response?.data?.code || error.code;
        const errorMessage =
          typeof errObj === 'object'
            ? errObj?.message
            : typeof error.response?.data?.error === 'string'
              ? error.response.data.error
              : error.message || 'Cafe not found. Please scan your table QR code or check the URL.';

        if (statusCode === 410 || errorCode === 'QR_EXPIRED' || statusCode === 423 || errorCode === 'TENANT_SUSPENDED') {
          setTenantState({ status: 'suspended', message: errorMessage });
          document.title = 'Cafe Suspended | Online Ordering Paused';
        } else {
          setTenantState({ status: 'not_found', message: errorMessage });
          document.title = 'Cafe Not Found | Please Scan QR';
        }
      });

    return () => {
      active = false;
    };
  }, [currentSearch]);

  // Real-time public branding & theme sync when café owner updates theme
  useEffect(() => {
    if (tenantState.status !== 'active' || !tenant?.id) return undefined;
    const socketOrigin =
      import.meta.env.VITE_API_URL ||
      (import.meta.env.PROD ? 'https://cafestore-nmue.onrender.com' : 'http://localhost:5000');

    const applyBrandingUpdate = (brandingPayload) => {
      if (!brandingPayload) return;
      setTenant((prev) => {
        const mergedBranding = { ...prev.branding, ...brandingPayload };
        const updated = {
          ...prev,
          name: mergedBranding.cafeDisplayName || prev.name,
          logoUrl: mergedBranding.logo !== undefined ? mergedBranding.logo : prev.logoUrl,
          logo: mergedBranding.logo !== undefined ? mergedBranding.logo : prev.logo,
          tagline: mergedBranding.tagline !== undefined ? mergedBranding.tagline : prev.tagline,
          theme: mergedBranding.theme || prev.theme,
          appearance: mergedBranding.appearance || prev.appearance,
          primaryColor: mergedBranding.primaryColor || prev.primaryColor,
          branding: mergedBranding,
        };
        applyThemeToDocument(mergedBranding);
        if (updated.slug) {
          writeCachedBranding(updated.slug, mergedBranding);
        }
        document.title = `${updated.name} | Order Online`;
        return updated;
      });
    };

    const socketCtrl = subscribeOrderSocket({
      baseUrl: socketOrigin,
      cafeId: String(tenant.id),
      cafeSlug: tenant.slug,
      terminal: 'customer',
      onBrandingUpdated: applyBrandingUpdate,
    });

    const unsubById = subscribeBrandingBroadcast(String(tenant.id), applyBrandingUpdate);
    const unsubBySlug = tenant.slug
      ? subscribeBrandingBroadcast(tenant.slug, applyBrandingUpdate)
      : () => {};

    let lastSyncAt = Date.now();
    const refreshPublicBranding = () => {
      if (document.visibilityState === 'hidden' || !tenant.slug) return;
      if (Date.now() - lastSyncAt < 3000) return;
      lastSyncAt = Date.now();
      api
        .get(`/public/cafes/${encodeURIComponent(tenant.slug)}`, {
          headers: { 'Cache-Control': 'no-cache' },
        })
        .then(({ data }) => {
          const cafeData = data?.data?.cafe || data?.data || data?.tenant;
          if (cafeData?.branding) applyBrandingUpdate(cafeData.branding);
        })
        .catch(() => {});
    };
    window.addEventListener('focus', refreshPublicBranding);
    document.addEventListener('visibilitychange', refreshPublicBranding);

    return () => {
      socketCtrl.close();
      unsubById();
      unsubBySlug();
      window.removeEventListener('focus', refreshPublicBranding);
      document.removeEventListener('visibilitychange', refreshPublicBranding);
    };
  }, [tenantState.status, tenant?.id, tenant?.slug]);

  const value = useMemo(() => tenant, [tenant]);

  if (tenantState.status === 'suspended') {
    return <TenantSuspendedScreen message={tenantState.message} />;
  }

  if (tenantState.status === 'not_found') {
    return <TenantNotFoundScreen message={tenantState.message} />;
  }

  if (tenantState.status === 'loading') {
    return (
      <CustomerLoadingScreen
        tenant={tenant}
        logoUrl={tenant?.logoUrl || ''}
        brandName={tenant?.name && tenant.name !== 'Café' ? tenant.name : 'CAFÉ'}
        tagline={tenant?.tagline || 'Your Perfect Coffee Moment'}
      />
    );
  }

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export const useTenant = () => useContext(TenantContext) || fallback;
