import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useTenant } from './context/TenantContext';
import { CafeThemeProvider, canAccessKds, UnauthorizedScreen } from '@cafe/shared';
import { wakeServer } from './services/api';
import LoginPage from './pages/LoginPage';
import KitchenDisplayPage from './pages/KitchenDisplayPage';
import ErrorBoundary from './components/ErrorBoundary';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';

export default function App() {
  const { isAuthenticated, loading, user, logout } = useAuth();
  const tenant = useTenant();

  useEffect(() => {
    wakeServer();
  }, []);

  if (loading) {
    return (
      <div className="kds-theme flex min-h-screen items-center justify-center bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-primary,#111827)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--color-primary,#047857)] border-t-transparent" />
          <span className="text-xs font-semibold tracking-wider text-[var(--color-text-secondary,#64748B)] uppercase">
            Connecting Kitchen Display...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="kds-theme min-h-screen bg-[var(--color-background,#F8FAF9)]">
        <LoginPage />
      </div>
    );
  }

  if (!canAccessKds(user)) {
    return (
      <UnauthorizedScreen
        appName="Kitchen Display"
        allowedRoles={['Kitchen / Barista', 'Manager', 'Owner']}
        user={user}
        onLogout={logout}
      />
    );
  }

  const kdsScreen = (
    <ErrorBoundary>
      <KitchenDisplayPage user={user} onLogout={logout} />
    </ErrorBoundary>
  );

  return (
    <CafeThemeProvider
      branding={tenant?.branding}
      cacheKey={tenant?.id || tenant?.slug || 'default'}
      userId={user?.id || ''}
    >
      <div className="kds-theme h-screen w-screen overflow-hidden bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-primary,#111827)]">
        <Analytics />
        <SpeedInsights />
        <Routes>
          <Route path="/" element={kdsScreen} />
          <Route path="/kitchen-display/*" element={kdsScreen} />
          <Route path="/order-history/*" element={kdsScreen} />
          <Route path="/kitchen-stations/*" element={kdsScreen} />
          <Route path="/menu-availability/*" element={kdsScreen} />
          <Route path="/notifications/*" element={kdsScreen} />
          <Route path="/kds-settings/*" element={kdsScreen} />
          <Route path="/settings/*" element={kdsScreen} />
          <Route path="*" element={kdsScreen} />
        </Routes>
      </div>
    </CafeThemeProvider>
  );
}
