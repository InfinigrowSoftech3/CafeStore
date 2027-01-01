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
import api, { getOnce } from '../services/api';

const AuthContext = createContext(null);

const clearKdsSessionStorage = () => {
  clearAllBrandingCaches();
  try {
    if (typeof window === 'undefined') return;
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith('kds:branch:')) sessionStorage.removeItem(k);
    }
    localStorage.removeItem('kds:activeBranchId');
    localStorage.removeItem('pos:activeBranchId');
    localStorage.removeItem('admin:activeBranchId');
  } catch {
    // ignore
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingCafeSelection, setPendingCafeSelection] = useState(null);

  useEffect(() => {
    let active = true;

    // 1. Support seamless single sign-on from Admin Back Office
    if (typeof window !== 'undefined') {
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const ssoToken = urlParams.get('sso') || urlParams.get('token');
        if (ssoToken) {
          clearKdsSessionStorage();
          setAccessToken(ssoToken);
          urlParams.delete('sso');
          urlParams.delete('token');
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
          clearKdsSessionStorage();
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
    clearKdsSessionStorage();
    setPendingCafeSelection(null);
    const accessToken = data.token || data.accessToken;
    setAccessToken(accessToken);
    if (data.refreshToken) setRefreshToken(data.refreshToken);
    const authUser = data.user;
    setSessionIdentity({ userId: authUser?.id, tenantId: authUser?.tenantId });
    setUser(authUser);
    return authUser;
  };

  const login = async (email, password, twoFactorCode, cafeId = '') => {
    clearTabSession();
    clearKdsSessionStorage();
    setUser(null);
    const { data } = await api.post('/auth/login', {
      email,
      password,
      ...(twoFactorCode && { twoFactorCode }),
      ...(cafeId && { cafeId }),
    });
    if (data?.requiresCafeSelection && Array.isArray(data?.cafes)) {
      setPendingCafeSelection({ selectionToken: data.selectionToken, cafes: data.cafes });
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

  const cancelCafeSelection = () => setPendingCafeSelection(null);

  const logout = async () => {
    const refreshToken = getRefreshToken();
    try {
      await api.post('/auth/logout', refreshToken ? { refreshToken } : {});
    } catch {
      // ignore
    }
    clearTabSession();
    clearKdsSessionStorage();
    setPendingCafeSelection(null);
    setUser(null);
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
    cancelCafeSelection,
    logout,
    updateUser,
    isAuthenticated: Boolean(user),
  }), [user, loading, pendingCafeSelection]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
