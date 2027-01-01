import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyThemeToDocument,
  getThemeTokens,
  readCachedBranding,
  resolveThemeId,
  writeCachedBranding,
} from '../themes.js';

const BrandThemeContext = createContext(null);
const THEME_SYNC_CHANNEL = 'cafe_theme_sync_v1';

export function CafeThemeProvider({
  branding = null,
  cacheKey = 'default',
  userId = '',
  onRemoteThemeUpdate,
  children,
}) {
  const [activeBranding, setActiveBranding] = useState(() => {
    const cached = readCachedBranding(cacheKey, userId);
    const initial = branding?.theme
      ? branding
      : cached || { theme: 'emerald', appearance: 'light', primaryColor: '#075B43', useCustomPrimary: false };
    applyThemeToDocument(initial);
    return initial;
  });

  useEffect(() => {
    if (!branding) return;
    const resolvedTheme = resolveThemeId(branding.theme);
    const appearance = branding.appearance === 'dark' ? 'dark' : 'light';
    const presetPrimary = getThemeTokens(resolvedTheme, appearance).palette.primary;
    const normalized = {
      theme: resolvedTheme,
      appearance,
      primaryColor: branding.primaryColor || presetPrimary,
      useCustomPrimary: branding.useCustomPrimary,
      cafeDisplayName: branding.cafeDisplayName || '',
      logo: branding.logo || '',
      tagline: branding.tagline || '',
    };
    setActiveBranding(normalized);
    applyThemeToDocument(normalized);
    if (cacheKey && cacheKey !== 'default') {
      writeCachedBranding(cacheKey, normalized, userId);
    }
  }, [
    branding?.theme,
    branding?.appearance,
    branding?.primaryColor,
    branding?.useCustomPrimary,
    branding?.cafeDisplayName,
    branding?.logo,
    branding?.tagline,
    cacheKey,
    userId,
  ]);

  // BroadcastChannel multi-tab live synchronization scoped strictly by cafe cacheKey
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined' || !cacheKey || cacheKey === 'default') {
      return undefined;
    }
    let channel;
    try {
      channel = new BroadcastChannel(THEME_SYNC_CHANNEL);
      channel.onmessage = (event) => {
        const msg = event?.data;
        if (!msg || String(msg.cafeKey) !== String(cacheKey) || !msg.branding) return;
        setActiveBranding(msg.branding);
        applyThemeToDocument(msg.branding);
        onRemoteThemeUpdate?.(msg.branding);
      };
    } catch {
      // BroadcastChannel unavailable in restricted environments
    }
    return () => {
      try {
        channel?.close();
      } catch { /* ignore */ }
    };
  }, [cacheKey, onRemoteThemeUpdate]);

  const broadcastThemeChange = useCallback((nextBranding) => {
    if (typeof BroadcastChannel === 'undefined' || !cacheKey || cacheKey === 'default' || !nextBranding) {
      return;
    }
    try {
      const channel = new BroadcastChannel(THEME_SYNC_CHANNEL);
      channel.postMessage({ cafeKey: String(cacheKey), branding: nextBranding });
      channel.close();
    } catch {
      // ignore
    }
  }, [cacheKey]);

  const previewTheme = useCallback((nextBranding) => {
    applyThemeToDocument(nextBranding);
    setActiveBranding((prev) => ({ ...prev, ...nextBranding }));
  }, []);

  const tokens = getThemeTokens(activeBranding?.theme, activeBranding?.appearance);

  return (
    <BrandThemeContext.Provider value={{ branding: activeBranding, tokens, previewTheme, broadcastThemeChange }}>
      {children}
    </BrandThemeContext.Provider>
  );
}

export const useCafeTheme = () => {
  const ctx = useContext(BrandThemeContext);
  return (
    ctx || {
      branding: { theme: 'emerald', appearance: 'light', primaryColor: '#075B43', useCustomPrimary: false },
      tokens: getThemeTokens('emerald', 'light'),
      previewTheme: applyThemeToDocument,
      broadcastThemeChange: () => {},
    }
  );
};
