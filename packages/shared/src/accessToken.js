const TOKEN_KEY = 'cafe:auth_token';
const REFRESH_TOKEN_KEY = 'cafe:refresh_token';
const SESSION_META_KEY = 'cafe:session_identity';

let inMemoryToken = null;
let inMemoryRefreshToken = null;

export const decodeTokenPayload = (token) => {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

export const isTokenExpired = (token) => {
  if (!token || typeof token !== 'string') return true;
  try {
    const payload = decodeTokenPayload(token);
    if (payload?.exp && typeof payload.exp === 'number') {
      return Date.now() >= payload.exp * 1000;
    }
    return false;
  } catch {
    return false;
  }
};

export const getAccessToken = () => {
  if (inMemoryToken) {
    if (isTokenExpired(inMemoryToken)) {
      setAccessToken(null);
      return null;
    }
    return inMemoryToken;
  }
  try {
    if (typeof window !== 'undefined') {
      // Strictly tab-scoped sessionStorage (never read shared localStorage across accounts/tabs)
      const stored = sessionStorage.getItem(TOKEN_KEY);
      if (stored) {
        if (isTokenExpired(stored)) {
          setAccessToken(null);
          return null;
        }
        inMemoryToken = stored;
        return stored;
      }
    }
  } catch {
    // Ignore storage errors (private mode, SSR)
  }
  return inMemoryToken;
};

export const setAccessToken = (token) => {
  inMemoryToken = token || null;
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        sessionStorage.setItem(TOKEN_KEY, token);
        const payload = decodeTokenPayload(token);
        if (payload?.id || payload?.tenantId) {
          sessionStorage.setItem(
            SESSION_META_KEY,
            JSON.stringify({
              userId: payload.id ? String(payload.id) : '',
              tenantId: payload.tenantId ? String(payload.tenantId) : '',
            })
          );
        }
      } else {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(SESSION_META_KEY);
      }
      // Always scrub any legacy shared localStorage token so accounts cannot leak across tabs
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
};

export const getRefreshToken = () => {
  if (inMemoryRefreshToken) return inMemoryRefreshToken;
  try {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem(REFRESH_TOKEN_KEY);
      if (stored) {
        inMemoryRefreshToken = stored;
        return stored;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return inMemoryRefreshToken;
};

export const setRefreshToken = (token) => {
  inMemoryRefreshToken = token || null;
  try {
    if (typeof window !== 'undefined') {
      if (token) {
        sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
      } else {
        sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
};

export const getSessionIdentity = () => {
  try {
    if (typeof window !== 'undefined') {
      const raw = sessionStorage.getItem(SESSION_META_KEY);
      if (raw) return JSON.parse(raw);
      const token = getAccessToken();
      const payload = decodeTokenPayload(token);
      if (payload) {
        return {
          userId: payload.id ? String(payload.id) : '',
          tenantId: payload.tenantId ? String(payload.tenantId) : '',
        };
      }
    }
  } catch {
    // Ignore
  }
  return { userId: '', tenantId: '' };
};

export const setSessionIdentity = ({ userId = '', tenantId = '' } = {}) => {
  try {
    if (typeof window !== 'undefined') {
      if (userId || tenantId) {
        sessionStorage.setItem(
          SESSION_META_KEY,
          JSON.stringify({ userId: String(userId || ''), tenantId: String(tenantId || '') })
        );
      } else {
        sessionStorage.removeItem(SESSION_META_KEY);
      }
    }
  } catch {
    // Ignore
  }
};

export const clearTabSession = () => {
  setAccessToken(null);
  setRefreshToken(null);
  setSessionIdentity({});
};
