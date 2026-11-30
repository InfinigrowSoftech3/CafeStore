import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { useAuth } from './context/AuthContext';
import { UnauthorizedScreen } from '@cafe/shared';
import { wakeServer } from './services/api';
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
import { effectiveRole } from './utils/roles';
import { LightModeProvider } from './context/LightModeContext';

function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, loading, user, logout } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-espresso-200 border-t-espresso-700" />
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const effective = effectiveRole(user?.role);
  if (allowedRoles && !allowedRoles.includes(effective)) {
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

// Café Admin Routes - wrapped with LightModeProvider
function CafeAdminLayout() {
  return (
    <LightModeProvider>
      <Outlet />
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
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/setup-wizard" element={<ProtectedRoute allowedRoles={['owner']}><SetupWizardPage /></ProtectedRoute>} />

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
          <Route path="/team" element={<ProtectedRoute allowedRoles={['owner']}><AdminLayout title="Team & Security"><TeamPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/billing" element={<ProtectedRoute allowedRoles={['owner']}><AdminLayout title="Plan & Billing"><BillingPage /></AdminLayout></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute allowedRoles={['owner']}><AdminLayout title="Café Settings"><TenantSettingsPage /></AdminLayout></ProtectedRoute>} />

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
