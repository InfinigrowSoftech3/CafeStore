import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(null);

const THEME_ATTR = 'data-theme';

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof document === 'undefined') return 'light';
    return document.documentElement.getAttribute(THEME_ATTR) === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    const sync = () => {
      const next = root.getAttribute(THEME_ATTR) === 'dark' ? 'dark' : 'light';
      setTheme(next);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: [THEME_ATTR] });
    return () => observer.disconnect();
  }, []);

  const isDark = theme === 'dark';

  const value = {
    theme,
    setTheme: () => {},
    toggleTheme: () => {},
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
  const { theme, toggleTheme, isDark } = useTheme();
  return { theme, setTheme: () => {}, toggleTheme, isDark };
}