import { createContext, useContext } from 'react';
import { useTenant } from './TenantContext';

const LightModeContext = createContext(null);

export function LightModeProvider({ children }) {
  const tenant = useTenant();
  const theme = tenant?.appearance === 'dark' ? 'dark' : 'light';
  const isDark = theme === 'dark';

  const value = {
    theme,
    setTheme: () => {},
    toggleTheme: () => {},
    isDark,
    mounted: true,
  };

  return (
    <LightModeContext.Provider value={value}>
      {children}
    </LightModeContext.Provider>
  );
}

export function useLightMode() {
  const context = useContext(LightModeContext);
  if (!context) {
    throw new Error('useLightMode must be used within a LightModeProvider');
  }
  return context;
}
