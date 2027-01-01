import { useEffect, useState } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { useAuth } from './context/AuthContext';
import { useTenant } from './context/TenantContext';
import { UnauthorizedScreen } from '@cafe/shared';
import { getServerWakeStatus, subscribeServerWake, wakeServer } from './services/api';
import AdminLoadingScreen from './components/common/AdminLoadingScreen';
import AdminLayout from './layouts/AdminLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import OrdersPage from './pages/OrdersPage';
import ProductsPage from './pages/ProductsPage';
import CategoriesPage from './pages/CategoriesPage';
import TablesPage from './pages/TablesPage';
import ProfilePage from './pages/ProfilePage';
import AnalyticsPage from './pages/AnalyticsPage';
import CustomersPage from './pages/CustomersPage';
import NotificationsPage from './pages/NotificationsPage';
import ExpensesPage from './pages/ExpensesPage';
import SuppliersPage from './pages/SuppliersPage';
import PurchasesPage from './pages/PurchasesPage';
import ReviewsPage from './pages/ReviewsPage';
import InventoryDashboardPage from './pages/inventory/InventoryDashboardPage';
import InventoryItemsPage from './pages/inventory/InventoryItemsPage';
import InventoryItemDetailPage from './pages/inventory/InventoryItemDetailPage';
import RecipeMappingPage from './pages/inventory/RecipeMappingPage';
import InventoryTransactionsPage from './pages/inventory/InventoryTransactionsPage';
import InventoryReportsPage from './pages/inventory/InventoryReportsPage';
import TeamPage from './pages/TeamPage';
import NotFoundPage from './pages/NotFoundPage';
import CouponsPage from './pages/CouponsPage';
import TenantSettingsPage from './pages/TenantSettingsPage';
import SignupPage from './pages/SignupPage';
import SetupWizardPage from './pages/SetupWizardPage';
import BillingPage from './pages/BillingPage';
import SuperAdminLoginPage from './pages/super-admin/SuperAdminLoginPage';
import SuperAdminDashboard from './pages/super-admin/SuperAdminDashboard';
import { effectiveRole, hasUserPermission, CafeThemeProvider } from '@cafe/shared';
import { LightModeProvider } from './context/LightModeContext';

function ProtectedRoute({ children, allowedRoles, requiredPermission }) {
  const { isAuthenticated, loading, user, logout } = useAuth();
  const tenant = useTenant();
  const [wakeStatus, setWakeStatus] = useState(() => getServerWakeStatus());

  useEffect(() => {
    setWakeStatus(getServerWakeStatus());
    return subscribeServerWake(setWakeStatus);
  }, []);

  if (loading || (isAuthenticated && tenant.tenantLoading && (!tenant.id || String(tenant.id) !== String(user?.tenantId)))) {
    const analyticsDone = wakeStatus === 'ready';
    const staffDone = !loading;
    const settingsDone = !loading && !tenant.tenantLoading;

    const stages = [
      {
        id: 'analytics',
        label: 'Analytics',
        status: analyticsDone ? 'completed' : 'current',
      },
      {
        id: 'staff-access',
        label: 'Staff Access',
        status: staffDone ? 'completed' : analyticsDone ? 'current' : 'pending',
      },
      {
        id: 'store-settings',
        label: 'Store Settings',
        status: settingsDone ? 'completed' : staffDone ? 'current' : 'pending',
      },
    ];

    const completedCount = [analyticsDone, staffDone, settingsDone].filter(Boolean).length;
    const realProgress = Math.round((completedCount / stages.length) * 100);

    return (
      <AdminLoadingScreen
        progress={realProgress}
        stages={stages}
        tenant={isAuthenticated ? tenant : null}
        logoUrl={isAuthenticated ? (tenant.logoUrl || '') : ''}
        brandName={isAuthenticated && tenant.name && tenant.name !== 'Café' ? `${tenant.name.toUpperCase()} ADMIN` : 'CAFÉ ADMIN'}
      />
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const effective = effectiveRole(user?.role);
  const normalizedAllowed = allowedRoles?.includes('owner') && !allowedRoles.includes('admin')
    ? [...allowedRoles, 'admin']
    : allowedRoles;
  const roleAllowed = !normalizedAllowed || normalizedAllowed.includes(effective);
  const permAllowed = requiredPermission && hasUserPermission(user, requiredPermission);
  if (!roleAllowed && !permAllowed) {
    return (
      <UnauthorizedScreen
        appName="Café Admin"
        allowedRoles={allowedRoles.map((r) => r.charAt(0).toUpperCase() + r.slice(1))}
        user={user}
        onLogout={logout}
      />
    );
  }

  return children;
}

// Café Admin Routes - wrapped with LightModeProvider, CafeThemeProvider, and .cafe-admin-theme
function CafeAdminLayout() {
  const { user } = useAuth();
  const tenant = useTenant();
  return (
    <LightModeProvider>
      <CafeThemeProvider
        branding={tenant?.branding}
        cacheKey={tenant?.id || tenant?.slug || 'default'}
        userId={user?.id || ''}
        onRemoteThemeUpdate={(remoteBranding) => tenant?.commitTenantBranding?.({ branding: remoteBranding })}
      >
        <div className="cafe-admin-theme min-h-full bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-primary,#111827)]">
          <Outlet />
        </div>
      </CafeThemeProvider>
    </LightModeProvider>
  );
}

export default function App() {
  useEffect(() => {
    wakeServer();
  }, []);

  return (
    <>
      <Analytics />
      <SpeedInsights dsn="CmYU8C4o7QrHziabP83DyQ2CEd" />
      <Routes>
        <Route path="/login" element={<div className="cafe-admin-theme min-h-screen"><LoginPage /></div>} />
        <Route path="/signup" element={<div className="cafe-admin-theme min-h-screen"><SignupPage /></div>} />
        <Route path="/setup-wizard" element={<ProtectedRoute allowedRoles={['owner']}><div className="cafe-admin-theme min-h-screen bg-[#F8FAF9]"><SetupWizardPage /></div></ProtectedRoute>} />

        {/* Super Admin Routes - use ThemeProvider from main.jsx */}
        <Route path="/super-admin/login" element={<SuperAdminLoginPage />} />
        <Route path="/super-admin" element={<SuperAdminDashboard />} />

        {/* Café Admin Routes - wrapped with LightModeProvider */}
        <Route element={<CafeAdminLayout />}>
          <Route path="/" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><Navigate to="/dashboard" replace /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Dashboard"><DashboardPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Orders"><OrdersPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/customers" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Customers CRM"><CustomersPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/coupons" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Coupons & Offers"><CouponsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Website Notifications"><NotificationsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/products" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Products"><ProductsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/categories" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Categories"><CategoriesPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/tables" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Tables & Floor Plan"><TablesPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/tables/:tableId" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Tables & Floor Plan"><TablesPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/expenses" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Operating Expenses"><ExpensesPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/suppliers" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Suppliers & Vendors"><SuppliersPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/purchases" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Purchase Orders"><PurchasesPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/reviews" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Customer Reviews"><ReviewsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="My Profile"><ProfilePage /></AdminLayout></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Analytics"><AnalyticsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/team" element={<ProtectedRoute allowedRoles={['owner']} requiredPermission="staff.view"><AdminLayout title="Team & Security"><TeamPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/billing" element={<ProtectedRoute allowedRoles={['owner']}><AdminLayout title="Plan & Billing"><BillingPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute allowedRoles={['owner']}><AdminLayout title="Café Settings"><TenantSettingsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/settings/appearance" element={<ProtectedRoute allowedRoles={['owner']}><AdminLayout title="Appearance & Branding"><TenantSettingsPage defaultTab="brand" /></AdminLayout></ProtectedRoute>} />

          {/* Inventory Routes */}
          <Route path="/inventory" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Inventory Dashboard"><InventoryDashboardPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/inventory/items" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Inventory Items"><InventoryItemsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/inventory/items/:id" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Item Details"><InventoryItemDetailPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/inventory/recipes" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Recipe / BOM Management"><RecipeMappingPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/inventory/mappings" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Recipe / BOM Management"><RecipeMappingPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/inventory/transactions" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Inventory Transactions"><InventoryTransactionsPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/inventory/reports" element={<ProtectedRoute allowedRoles={['owner', 'manager']}><AdminLayout title="Inventory Reports"><InventoryReportsPage /></AdminLayout></ProtectedRoute>} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
