import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearAllBrandingCaches,
  clearTabSession,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setRefreshToken,
  setSessionIdentity,
} from '@cafe/shared';
import api, { clearApiCache, clearScopedBranchStorage, getOnce } from '../services/api';

const AuthContext = createContext(null);

const resetClientSessionCaches = () => {
  clearApiCache();
  clearAllBrandingCaches();
  clearScopedBranchStorage();
  delete api.defaults.headers.common['X-Branch-Id'];
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingCafeSelection, setPendingCafeSelection] = useState(null);

  useEffect(() => {
    const isSignup = typeof window !== 'undefined' && window.location.pathname.startsWith('/signup');
    if (isSignup) {
      setLoading(false);
      return;
    }

    // Support seamless SSO handoff from another panel if provided
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const ssoToken = urlParams.get('sso');
        if (ssoToken) {
          resetClientSessionCaches();
          setAccessToken(ssoToken);
          urlParams.delete('sso');
          const cleanSearch = urlParams.toString() ? `?${urlParams.toString()}` : '';
          window.history.replaceState({}, document.title, window.location.pathname + cleanSearch);
        }
      } catch {
        // Ignore URL parsing errors
      }
    }

    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    let active = true;
    getOnce('/auth/me')
      .then((res) => {
        if (active) {
          const authUser = res.data.user;
          setSessionIdentity({ userId: authUser?.id, tenantId: authUser?.tenantId });
          setUser(authUser);
        }
      })
      .catch(() => {
        if (active) {
          clearTabSession();
          resetClientSessionCaches();
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const applyAuthenticatedSession = (data) => {
    resetClientSessionCaches();
    setPendingCafeSelection(null);
    const accessToken = data.token || data.accessToken;
    setAccessToken(accessToken);
    if (data.refreshToken) {
      setRefreshToken(data.refreshToken);
    }
    const authUser = data.user;
    setSessionIdentity({ userId: authUser?.id, tenantId: authUser?.tenantId });
    setUser(authUser);
    return authUser;
  };

  const login = async (email, password, twoFactorCode, cafeId = '') => {
    resetClientSessionCaches();
    clearTabSession();
    setUser(null);

    const { data } = await api.post('/auth/login', {
      email,
      password,
      ...(twoFactorCode && { twoFactorCode }),
      ...(cafeId && { cafeId }),
    });

    if (data?.requiresCafeSelection && Array.isArray(data?.cafes)) {
      const pending = {
        selectionToken: data.selectionToken,
        cafes: data.cafes,
      };
      setPendingCafeSelection(pending);
      return { requiresCafeSelection: true, cafes: data.cafes };
    }

    return applyAuthenticatedSession(data);
  };

  const selectCafe = async (cafeId) => {
    if (!pendingCafeSelection?.selectionToken) {
      throw new Error('Cafe selection session expired. Please sign in again.');
    }
    const { data } = await api.post('/auth/select-cafe', {
      selectionToken: pendingCafeSelection.selectionToken,
      cafeId,
    });
    return applyAuthenticatedSession(data);
  };

  const switchCafe = async (cafeId) => {
    const { data } = await api.post('/auth/switch-cafe', { cafeId });
    return applyAuthenticatedSession(data);
  };

  const cancelCafeSelection = () => {
    setPendingCafeSelection(null);
  };

  const logout = async () => {
    const refreshToken = getRefreshToken();
    try {
      await api.post('/auth/logout', refreshToken ? { refreshToken } : {});
    } catch {
      // ignore logout failures and keep the UI in a safe logged-out state
    }

    clearTabSession();
    resetClientSessionCaches();
    setPendingCafeSelection(null);
    setUser(null);
  };

  const setAuthSession = (token, authUser, refreshToken = null) => {
    resetClientSessionCaches();
    setPendingCafeSelection(null);
    setAccessToken(token);
    if (refreshToken) setRefreshToken(refreshToken);
    setSessionIdentity({ userId: authUser?.id, tenantId: authUser?.tenantId });
    setUser(authUser);
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  const value = useMemo(() => ({
    user,
    loading,
    pendingCafeSelection,
    login,
    selectCafe,
    switchCafe,
    cancelCafeSelection,
    logout,
    updateUser,
    setAuthSession,
    isAuthenticated: Boolean(user),
  }), [user, loading, pendingCafeSelection]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
