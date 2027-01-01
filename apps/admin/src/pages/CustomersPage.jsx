import { useEffect, useState } from 'react';
import {
  Users, UserCheck, UserX, UserPlus, ShieldAlert,
  Search, Download, Eye, Ban, CheckCircle2, ChevronLeft,
  ChevronRight, X, Phone, Mail, Calendar, ShoppingBag,
  ArrowUpDown, Loader2, RefreshCw, Sparkles, Tag, Check, AlertCircle,
  MessageSquare, Bell, Smartphone, DollarSign, Clock, ShieldCheck
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useTenant } from '../context/TenantContext';
import { formatMoney } from '../utils/money';
import PageHeader from '../components/common/PageHeader';
import StatusPill from '../components/common/StatusPill';
import EmptyState from '../components/common/EmptyState';
import Drawer from '../components/common/Drawer';
import SearchInput from '../components/common/SearchInput';
import CustomSelect from '../components/common/CustomSelect';

export default function CustomersPage() {
  const tenant = useTenant();
  const currency = tenant?.currency || tenant?.settings?.currency || '₹';

  const [customers, setCustomers] = useState([]);
  const [stats, setStats] = useState({
    totalCustomers: 0,
    marketingOptedIn: 0,
    marketingOptedOut: 0,
    activeCustomers: 0,
    newThisMonth: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Filters & Pagination state
  const [search, setSearch] = useState('');
  const [consentFilter, setConsentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [frequencyFilter, setFrequencyFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Profile Drawer state
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [editingNotes, setEditingNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [syncingOrders, setSyncingOrders] = useState(false);

  // Sync historical orders into customer CRM profiles
  const handleSyncOrders = async () => {
    setSyncingOrders(true);
    try {
      const { data } = await api.post('/marketing/sync-orders');
      toast.success(`Synced ${data.syncedOrders || 0} orders! Total customers: ${data.totalCustomers || 0}`);
      fetchStats();
      fetchCustomers();
    } catch (err) {
      toast.error(err.message || 'Failed to sync orders');
    } finally {
      setSyncingOrders(false);
    }
  };

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const { data } = await api.get('/customers/stats');
      setStats(data.stats || {});
    } catch (err) {
      // Non-critical
    } finally {
      setStatsLoading(false);
    }
  };

  // Fetch Customers List with Timeout (Fixes Bug #7)
  const fetchCustomers = async () => {
    setLoading(true);
    setErrorMessage('');

    // Timeout safety
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (consentFilter) params.set('marketingConsent', consentFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (frequencyFilter) params.set('frequency', frequencyFilter);
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      params.set('page', page.toString());
      params.set('limit', '15');

      const { data } = await api.get(`/customers?${params.toString()}`, {
        signal: controller.signal
      });

      setCustomers(data.customers || []);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.total || 0);
    } catch (err) {
      if (err.name === 'CanceledError' || err.name === 'AbortError') {
        setErrorMessage('Request timed out while loading customers. Check your connection or click Retry.');
      } else {
        setErrorMessage(err.message || 'Unable to load customer database.');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [search, consentFilter, statusFilter, frequencyFilter, sortBy, sortOrder, page]);

  const openProfile = async (customer) => {
    setSelectedCustomer(customer);
    setProfileLoading(true);
    setEditingNotes(customer.notes || '');
    try {
      const { data } = await api.get(`/customers/${customer._id}`);
      setProfileData(data);
      setEditingNotes(data.customer?.notes || '');
    } catch (err) {
      toast.error(err.message || 'Failed to load customer profile');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      toast.loading('Preparing CSV export...', { id: 'csv-export' });
      const response = await api.get('/customers/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${tenant?.slug || 'cafe'}-customers-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Customer CSV downloaded!', { id: 'csv-export' });
    } catch (err) {
      toast.error('Failed to export CSV', { id: 'csv-export' });
    }
  };

  const handleToggleBlock = async (customer) => {
    const newStatus = customer.status === 'blocked' ? 'active' : 'blocked';
    try {
      const { data } = await api.put(`/customers/${customer._id}`, { status: newStatus });
      setCustomers((prev) => prev.map((c) => (c._id === customer._id ? data.customer : c)));
      if (selectedCustomer?._id === customer._id) {
        setSelectedCustomer(data.customer);
      }
      toast.success(`Customer marked as ${newStatus}`);
      fetchStats();
    } catch (err) {
      toast.error(err.message || 'Failed to update status');
    }
  };

  const handleToggleConsent = async (customer) => {
    try {
      const endpoint = customer.marketingConsent
        ? `/customers/${customer._id}/unsubscribe`
        : `/customers/${customer._id}/subscribe`;

      const { data } = await api.post(endpoint);
      setCustomers((prev) => prev.map((c) => (c._id === customer._id ? data.customer : c)));
      if (selectedCustomer?._id === customer._id) {
        setSelectedCustomer(data.customer);
      }
      toast.success(data.message || 'Marketing consent updated');
      fetchStats();
    } catch (err) {
      toast.error(err.message || 'Failed to update consent');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedCustomer) return;
    setSavingNotes(true);
    try {
      const { data } = await api.put(`/customers/${selectedCustomer._id}`, { notes: editingNotes });
      setSelectedCustomer(data.customer);
      setCustomers((prev) => prev.map((c) => (c._id === selectedCustomer._id ? data.customer : c)));
      toast.success('Internal notes saved');
    } catch (err) {
      toast.error(err.message || 'Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  // Determine loyalty tag
  const getCustomerTag = (customer) => {
    const orders = customer.totalOrders || 0;
    const spent = customer.totalSpent || 0;
    if (orders >= 5 || spent >= 2500) {
      return { label: 'VIP Guest', bg: 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border' };
    }
    if (orders >= 2) {
      return { label: 'Repeat Regular', bg: 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border' };
    }
    return { label: 'New Guest', bg: 'bg-theme-surface-muted text-theme-text-secondary border-theme-border' };
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Customer CRM & Profiles"
        subtitle="Guest profiles, visit frequencies, lifetime spending, and WhatsApp/SMS opt-in consent."
        breadcrumbs={[
          { label: 'Growth', to: '/customers' },
          { label: 'Customers' }
        ]}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSyncOrders}
              disabled={syncingOrders}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated shadow-xs transition"
              title="Sync historical table orders into customer CRM"
            >
              <RefreshCw size={13} className={syncingOrders ? 'animate-spin' : ''} />
              <span>Sync Orders to CRM</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        }
      />

      {/* CRM Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text-muted">Total Guests</span>
          <div className="mt-1 text-2xl font-bold font-display text-theme-text-primary">
            {stats.totalCustomers || totalCount}
          </div>
          <p className="text-[10px] text-theme-text-muted mt-0.5">Identified via QR ordering</p>
        </div>

        <div className="rounded-2xl border border-theme-success-border bg-theme-success-bg p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-theme-success-text">Opted-in for Promo</span>
          <div className="mt-1 text-2xl font-bold font-display text-theme-success-text">
            {stats.marketingOptedIn || 0}
          </div>
          <p className="text-[10px] text-theme-success-text opacity-85 mt-0.5">Consented for WhatsApp & SMS</p>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text-muted">Opted-out</span>
          <div className="mt-1 text-2xl font-bold font-display text-theme-text-primary">
            {stats.marketingOptedOut || 0}
          </div>
          <p className="text-[10px] text-theme-text-muted mt-0.5">Transactional orders only</p>
        </div>

        <div className="rounded-2xl border border-theme-primary-border bg-theme-primary-subtle p-4 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-theme-primary-text">New This Month</span>
          <div className="mt-1 text-2xl font-bold font-display text-theme-primary-text">
            {stats.newThisMonth || 0}
          </div>
          <p className="text-[10px] text-theme-primary-text opacity-85 mt-0.5">First visit in last 30 days</p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-3.5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="flex-1 max-w-md">
            <SearchInput
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              onClear={() => { setSearch(''); setPage(1); }}
              placeholder="Search by name, phone (+91), email..."
            />
          </div>

          {/* Quick Filter Selectors */}
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <CustomSelect
              value={consentFilter}
              onChange={(val) => {
                setConsentFilter(typeof val === 'object' ? val.target.value : val);
                setPage(1);
              }}
              placeholder="All Consent States"
              options={[
                { value: '', label: 'All Consent States' },
                { value: 'true', label: 'Marketing Opted-In' },
                { value: 'false', label: 'Opted-Out' },
              ]}
              className="flex-1 sm:flex-initial min-w-[145px]"
            />

            <CustomSelect
              value={frequencyFilter}
              onChange={(val) => {
                setFrequencyFilter(typeof val === 'object' ? val.target.value : val);
                setPage(1);
              }}
              placeholder="All Frequencies"
              options={[
                { value: '', label: 'All Frequencies' },
                { value: '5+', label: 'Regulars (5+ visits)' },
                { value: '2-4', label: 'Repeat (2–4 visits)' },
                { value: '1', label: 'First-time (1 visit)' },
              ]}
              className="flex-1 sm:flex-initial min-w-[140px]"
            />
          </div>
        </div>
      </div>

      {/* Error state with Retry button (Fixes Bug #7) */}
      {errorMessage ? (
        <div className="rounded-3xl border border-theme-danger-border bg-theme-danger-bg p-8 text-center space-y-3">
          <AlertCircle size={32} className="mx-auto text-theme-danger" />
          <h3 className="font-display text-base font-bold text-theme-danger-text">Failed to Load Customers</h3>
          <p className="text-xs text-theme-danger-text opacity-90 max-w-md mx-auto">{errorMessage}</p>
          <button
            type="button"
            onClick={fetchCustomers}
            className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw size={13} /> Retry Loading
          </button>
        </div>
      ) : loading ? (
        /* Skeletons instead of stuck text */
        <div className="rounded-3xl border border-theme-border bg-theme-surface p-4 space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 w-full animate-pulse rounded-2xl bg-theme-surface-muted border border-theme-border" />
          ))}
        </div>
      ) : customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description={search ? `No guests match "${search}".` : "Guests who order via table QR or settle at counter will automatically populate here."}
          actionLabel="Sync Historical Orders"
          onAction={handleSyncOrders}
        />
      ) : (
        /* Table with Avatar Rows, Loyalty Tags, and Consent Badges */
        <div className="overflow-hidden rounded-3xl border border-theme-border bg-theme-surface shadow-xs">
          <div className="overflow-x-auto touch-scroll">
            <table className="w-full text-left text-xs min-w-[650px]">
              <thead className="border-b border-theme-border bg-theme-surface-elevated font-bold uppercase tracking-wider text-theme-text-muted">
                <tr>
                  <th className="py-3 px-4">Guest</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Loyalty Tier</th>
                  <th className="py-3 px-4 text-center">Visits</th>
                  <th className="py-3 px-4 text-right">Lifetime Spend</th>
                  <th className="py-3 px-4">Consent</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-divider">
                {customers.map((customer) => {
                  const tag = getCustomerTag(customer);
                  const initialLetter = (customer.name || customer.phone || 'G').charAt(0).toUpperCase();

                  return (
                    <tr
                      key={customer._id}
                      onClick={() => openProfile(customer)}
                      className="cursor-pointer hover:bg-theme-surface-elevated transition"
                    >
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-theme-primary font-display text-xs font-bold text-theme-primary-foreground shadow-2xs">
                            {initialLetter}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-theme-text-primary block truncate">
                              {customer.name || 'Guest'}
                            </span>
                            <span className="text-[10px] text-theme-text-muted">
                              Joined {new Date(customer.createdAt).toLocaleDateString([], { month: 'short', year: 'numeric' })}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Phone / Email */}
                      <td className="py-3 px-4 font-mono text-theme-text-secondary">
                        {customer.phone || customer.email || '—'}
                      </td>

                      {/* Loyalty Tag */}
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${tag.bg}`}>
                          {tag.label}
                        </span>
                      </td>

                      {/* Visits */}
                      <td className="py-3 px-4 text-center font-bold text-theme-text-primary">
                        {customer.totalOrders || 1}
                      </td>

                      {/* Lifetime Spend */}
                      <td className="py-3 px-4 text-right font-bold text-theme-text-primary font-mono tabular-nums">
                        {formatMoney(customer.totalSpent || 0, currency)}
                      </td>

                      {/* Marketing Consent */}
                      <td className="py-3 px-4">
                        {customer.marketingConsent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-theme-success-bg px-2 py-0.5 text-[10px] font-semibold text-theme-success-text border border-theme-success-border">
                            <CheckCircle2 size={10} /> Opted-in
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-theme-surface-muted px-2 py-0.5 text-[10px] font-semibold text-theme-text-secondary">
                            Opted-out
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openProfile(customer)}
                          className="rounded-lg p-1.5 text-theme-text-muted hover:text-theme-text-primary hover:bg-theme-surface-muted transition"
                          title="View Profile Drawer"
                        >
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-theme-border bg-theme-surface-elevated p-3 text-xs text-theme-text-secondary">
              <span>Showing {customers.length} of {totalCount} profiles</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-theme-border bg-theme-surface px-3 py-1 text-xs font-semibold text-theme-text-primary disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="font-bold text-theme-text-primary">Page {page} of {totalPages}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-theme-border bg-theme-surface px-3 py-1 text-xs font-semibold text-theme-text-primary disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CUSTOMER PROFILE DRAWER */}
      <Drawer
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.name || 'Guest Profile'}
        subtitle={selectedCustomer?.phone || selectedCustomer?.email || 'Walk-in'}
        width="max-w-md"
        footer={
          selectedCustomer && (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleToggleConsent(selectedCustomer)}
                className="rounded-xl border border-theme-border px-3 py-2 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated transition"
              >
                {selectedCustomer.marketingConsent ? 'Revoke Consent' : 'Opt-in Customer'}
              </button>
              <button
                type="button"
                onClick={() => handleToggleBlock(selectedCustomer)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  selectedCustomer.status === 'blocked'
                    ? 'border border-theme-success-border bg-theme-success-bg text-theme-success-text'
                    : 'border border-theme-danger-border bg-theme-danger-bg text-theme-danger-text'
                }`}
              >
                {selectedCustomer.status === 'blocked' ? 'Unblock' : 'Block Guest'}
              </button>
            </div>
          )
        }
      >
        {selectedCustomer && (
          <div className="space-y-5">
            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-theme-border bg-theme-surface-elevated p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted">Lifetime Spend</span>
                <div className="mt-1 font-mono text-base font-bold text-theme-text-primary">
                  {formatMoney(selectedCustomer.totalSpent || 0, currency)}
                </div>
              </div>
              <div className="rounded-2xl border border-theme-border bg-theme-surface-elevated p-3.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-theme-text-muted">Total Visits</span>
                <div className="mt-1 font-mono text-base font-bold text-theme-text-primary">
                  {selectedCustomer.totalOrders || 1} Orders
                </div>
              </div>
            </div>

            {/* Internal Barista Notes */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-theme-text-primary">
                Staff & Barista Preferences Note
              </label>
              <textarea
                rows={3}
                value={editingNotes}
                onChange={(e) => setEditingNotes(e.target.value)}
                placeholder="e.g. Likes extra hot oat flat white, allergic to walnuts, preferred Table 4..."
                className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg p-2.5 text-xs text-theme-text-primary focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary"
              />
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={savingNotes}
                className="btn-primary rounded-xl px-3 py-1.5 text-xs font-semibold shadow-xs"
              >
                {savingNotes ? 'Saving...' : 'Save Notes'}
              </button>
            </div>

            {/* Recent Orders List in Profile */}
            <div className="space-y-2.5 pt-2 border-t border-theme-divider">
              <h4 className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary">
                Order History
              </h4>
              {profileLoading ? (
                <div className="py-6 text-center text-xs text-theme-text-muted">
                  <Loader2 size={18} className="animate-spin mx-auto text-theme-primary mb-1" />
                  Loading order history...
                </div>
              ) : profileData?.orders?.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {profileData.orders.map((ord) => (
                    <div key={ord._id} className="rounded-xl border border-theme-border p-3 bg-theme-surface-elevated text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-theme-text-primary">{ord.orderNumber}</span>
                        <span className="font-mono font-bold text-theme-text-primary">{formatMoney(ord.total, currency)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-theme-text-muted">
                        <span>Table {ord.tableNumber}</span>
                        <span>{new Date(ord.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-theme-text-muted italic">No past detailed orders recorded.</p>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
