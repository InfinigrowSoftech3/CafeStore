import { useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { canAccessKds, UnauthorizedScreen } from '@cafe/shared';
import { wakeServer } from './services/api';
import LoginPage from './pages/LoginPage';
import KitchenDisplayPage from './pages/KitchenDisplayPage';
import ErrorBoundary from './components/ErrorBoundary';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';

export default function App() {
  const { isAuthenticated, loading, user, logout } = useAuth();

  useEffect(() => {
    wakeServer();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F8F5] text-[#102A20]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#064E35] border-t-transparent" />
          <span className="text-xs font-semibold tracking-wider text-[#64748B] uppercase">
            Connecting Kitchen Display...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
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

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#F4F8F5] text-[#102A20]">
      <Analytics />
      <SpeedInsights />
      <ErrorBoundary>
        <KitchenDisplayPage user={user} onLogout={logout} />
      </ErrorBoundary>
    </div>
  );
}
