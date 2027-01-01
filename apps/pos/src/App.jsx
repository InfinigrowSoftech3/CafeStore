import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { useTenant } from './context/TenantContext';
import { canAccessPos, CafeThemeProvider, UnauthorizedScreen } from '@cafe/shared';
import { wakeServer } from './services/api';
import LoginPage from './pages/LoginPage';
import POSPage from './pages/POSPage';
import ErrorBoundary from './components/ErrorBoundary';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { PosToaster } from './components/ui';

export default function App() {
  const { isAuthenticated, loading, user, logout } = useAuth();
  const tenant = useTenant();

  useEffect(() => {
    wakeServer();
  }, []);

  if (loading) {
    return (
      <div className="pos-theme flex min-h-screen items-center justify-center bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-primary,#111827)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--color-primary)] border-t-transparent" />
          <span className="text-xs font-bold text-[var(--color-text-secondary,#64748B)] tracking-wider uppercase font-mono">
            Connecting Station...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="pos-theme min-h-screen bg-[var(--color-background,#F8FAF9)]">
        <LoginPage />
      </div>
    );
  }

  // Role & permission gate check
  if (!canAccessPos(user)) {
    return (
      <UnauthorizedScreen
        appName="POS Terminal"
        allowedRoles={['Cashier', 'Manager', 'Owner']}
        user={user}
        onLogout={logout}
      />
    );
  }

  const posScreen = (
    <ErrorBoundary>
      <POSPage onLogout={logout} user={user} tenant={tenant} />
    </ErrorBoundary>
  );

  return (
    <CafeThemeProvider
      branding={tenant?.branding}
      cacheKey={tenant?.id || tenant?.slug || 'default'}
      userId={user?.id || ''}
    >
      <div className="pos-theme flex flex-col h-screen w-screen overflow-hidden bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-primary,#111827)] font-sans select-none">
      <Analytics />
      <SpeedInsights dsn="CmYU8C4o7QrHziabP83DyQ2CEd" />
      <PosToaster />

      {/* ── Main POS Terminal Interface ────────────────────────────── */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col">
        <Routes>
          <Route path="/" element={posScreen} />
          <Route path="/counter/*" element={posScreen} />
          <Route path="/dine-in/*" element={posScreen} />
          <Route path="/takeaway/*" element={posScreen} />
          <Route path="/delivery/*" element={posScreen} />
          <Route path="/orders/*" element={posScreen} />
          <Route path="/customers/*" element={posScreen} />
          <Route path="/tables/*" element={posScreen} />
          <Route path="/reports/*" element={posScreen} />
          <Route path="/settings/*" element={posScreen} />
          <Route path="*" element={posScreen} />
        </Routes>
      </main>
    </div>
    </CafeThemeProvider>
  );
}
