import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  applyThemeToDocument,
  CAFE_THEMES,
  getThemeTokens,
  readCachedBranding,
  writeCachedBranding,
} from '../themes.js';

const BrandThemeContext = createContext(null);

export function CafeThemeProvider({
  branding = null,
  cacheKey = 'default',
  children,
}) {
  const [activeBranding, setActiveBranding] = useState(() => {
    const cached = readCachedBranding(cacheKey);
    const initial = branding?.theme
      ? branding
      : cached || { theme: 'emerald', appearance: 'light', primaryColor: '#075B43' };
    applyThemeToDocument(initial);
    return initial;
  });

  useEffect(() => {
    if (!branding) return;
    const normalized = {
      theme: CAFE_THEMES[branding.theme] ? branding.theme : 'emerald',
      appearance: branding.appearance === 'dark' ? 'dark' : 'light',
      primaryColor: branding.primaryColor || getThemeTokens(branding.theme, branding.appearance).palette.primary,
      cafeDisplayName: branding.cafeDisplayName || '',
      logo: branding.logo || '',
      tagline: branding.tagline || '',
    };
    setActiveBranding(normalized);
    applyThemeToDocument(normalized);
    if (cacheKey && cacheKey !== 'default') {
      writeCachedBranding(cacheKey, normalized);
    }
  }, [
    branding?.theme,
    branding?.appearance,
    branding?.primaryColor,
    branding?.cafeDisplayName,
    branding?.logo,
    branding?.tagline,
    cacheKey,
  ]);

  const previewTheme = useCallback((nextBranding) => {
    applyThemeToDocument(nextBranding);
    setActiveBranding((prev) => ({ ...prev, ...nextBranding }));
  }, []);

  const tokens = getThemeTokens(activeBranding?.theme, activeBranding?.appearance);

  return (
    <BrandThemeContext.Provider value={{ branding: activeBranding, tokens, previewTheme }}>
      {children}
    </BrandThemeContext.Provider>
  );
}

export const useCafeTheme = () => {
  const ctx = useContext(BrandThemeContext);
  return (
    ctx || {
      branding: { theme: 'emerald', appearance: 'light', primaryColor: '#075B43' },
      tokens: getThemeTokens('emerald', 'light'),
      previewTheme: applyThemeToDocument,
    }
  );
};
