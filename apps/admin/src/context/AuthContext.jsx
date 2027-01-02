import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
  const [authError, setAuthError] = useState('');
  const [pendingCafeSelection, setPendingCafeSelection] = useState(null);
  const activeVerifyIdRef = useRef(0);

  const verifySession = useCallback(async ({ skipSso = false } = {}) => {
    const verifyId = ++activeVerifyIdRef.current;
    const isSignup = typeof window !== 'undefined' && window.location.pathname.startsWith('/signup');
    if (isSignup) {
      setAuthError('');
      setLoading(false);
      return;
    }

    // Support seamless SSO handoff from another panel if provided
    if (!skipSso && typeof window !== 'undefined') {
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
      setAuthError('');
      setUser(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setAuthError('');

    try {
      const res = await getOnce('/auth/me');
      if (activeVerifyIdRef.current !== verifyId) return;
      const authUser = res.data.user;
      setSessionIdentity({ userId: authUser?.id, tenantId: authUser?.tenantId });
      setUser(authUser);
      setAuthError('');
    } catch (err) {
      if (activeVerifyIdRef.current !== verifyId) return;
      const status = err?.status || err?.response?.status;
      if (status === 401 || status === 403) {
        clearTabSession();
        resetClientSessionCaches();
        setUser(null);
        setAuthError('');
      } else {
        setAuthError(
          err?.isTimeout
            ? 'Verifying staff access timed out. Please try again.'
            : (err?.message || 'Unable to verify your session. Please try again.')
        );
      }
    } finally {
      if (activeVerifyIdRef.current === verifyId) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    verifySession();
    return () => {
      activeVerifyIdRef.current += 1;
    };
  }, [verifySession]);

  const retryAuth = useCallback(() => {
    clearApiCache('/auth/me');
    return verifySession({ skipSso: true });
  }, [verifySession]);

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
    authError,
    retryAuth,
    pendingCafeSelection,
    login,
    selectCafe,
    switchCafe,
    cancelCafeSelection,
    logout,
    updateUser,
    setAuthSession,
    isAuthenticated: Boolean(user),
  }), [user, loading, authError, retryAuth, pendingCafeSelection]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
