import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

const THEME_ATTR = 'data-theme';

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    if (typeof document === 'undefined') return 'light';
    return document.documentElement.getAttribute(THEME_ATTR) === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    const sync = () => {
      const next = root.getAttribute(THEME_ATTR) === 'dark' ? 'dark' : 'light';
      setThemeState(next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: [THEME_ATTR] });
    return () => observer.disconnect();
  }, []);

  const setTheme = useCallback((nextMode) => {
    const mode = nextMode === 'dark' ? 'dark' : 'light';
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.setAttribute(THEME_ATTR, mode);
      root.classList.toggle('dark', mode === 'dark');
      root.classList.toggle('light', mode !== 'dark');
      root.style.colorScheme = mode;
    }
    setThemeState(mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const isDark = theme === 'dark';

  const value = {
    theme,
    setTheme,
    toggleTheme,
    isDark,
    mounted: true,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

// Backwards compatibility hook for Super Admin components
export function useSuperAdminTheme() {
  const { theme, setTheme, toggleTheme, isDark } = useTheme();
  return { theme, setTheme, toggleTheme, isDark };
}
