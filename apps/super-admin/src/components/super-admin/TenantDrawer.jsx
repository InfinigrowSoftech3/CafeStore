import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Store, ArrowUpRight, ShieldAlert, CheckCircle2, Eye, ExternalLink,
  Layers, Copy, Calendar, Mail, MapPin, Phone, DollarSign, Clock, Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { env } from '../../config/env';

export default function TenantDrawer({
  isOpen,
  onClose,
  tenant,
  auditLogs = [],
  onOpenPanel,
  onImpersonate,
  onChangePlan,
  onToggleStatus,
}) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'settings' | 'orders' | 'audit'
  const [copied, setCopied] = useState(false);
  const [recentOrders, setRecentOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !tenant?.id || activeTab !== 'orders') return;
    let active = true;
    const loadTenantOrders = async () => {
      setOrdersLoading(true);
      try {
        const token = sessionStorage.getItem('brewhaus_superadmin_token');
        const { data } = await api.get(`/platform/admin/tenants/${tenant.id}/orders`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (active) setRecentOrders(Array.isArray(data?.orders) ? data.orders : []);
      } catch {
        if (active) setRecentOrders([]);
      } finally {
        if (active) setOrdersLoading(false);
      }
    };
    loadTenantOrders();
    return () => { active = false; };
  }, [isOpen, tenant?.id, activeTab]);

  if (!isOpen || !tenant) return null;

  const customerBase = env?.customerUrl || 'https://cafestore-customer.vercel.app';
  const liveStorefrontUrl = `${customerBase}/menu?cafe=${tenant.slug}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(liveStorefrontUrl);
    setCopied(true);
    toast.success('Live URL copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const isSuspended = tenant.status === 'suspended';

  // Filter audit logs for this specific tenant
  const tenantAuditLogs = auditLogs.filter(
    (log) =>
      log.targetTenantSlug === tenant.slug ||
      String(log.targetTenantId) === String(tenant.id) ||
      (log.details && log.details.targetTenantSlug === tenant.slug)
  );

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-hidden">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0"
          style={{ backgroundColor: 'var(--drawer-backdrop, rgba(7, 18, 58, 0.65))', backdropFilter: 'blur(4px)' }}
        />

        {/* Drawer panel */}
        <div className="fixed inset-y-0 right-0 flex max-w-full pl-0 sm:pl-10">
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 350 }}
            className="w-screen max-w-full sm:max-w-xl flex flex-col justify-between custom-scrollbar"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderLeftColor: 'var(--border-primary)',
              color: 'var(--text-primary)',
              boxShadow: 'var(--popover-shadow)',
            }}
          >
            {/* Header */}
            <div className="p-4 sm:p-6 border-b border-[var(--border-primary)] bg-[var(--hover-bg)]/80">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--sa-primary-subtle)] to-[var(--sa-primary-tint)] border border-[var(--sa-primary-border)] text-[var(--sa-primary)] font-bold text-sm sm:text-base shadow-inner">
                    {tenant.settings?.logoUrl ? (
                      <img src={tenant.settings.logoUrl} alt="" className="h-full w-full rounded-2xl object-cover" />
                    ) : (
                      tenant.name.slice(0, 2).toUpperCase()
                    )}
                  </div>

                  <div className="min-w-0 truncate">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight truncate">
                        {tenant.name}
                      </h2>
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border shrink-0"
                        style={{
                          backgroundColor: isSuspended ? 'var(--status-suspended-bg)' : 'var(--status-active-bg)',
                          color: isSuspended ? 'var(--status-suspended-text)' : 'var(--status-active-text)',
                          borderColor: isSuspended ? 'var(--status-suspended-border)' : 'var(--status-active-border)',
                        }}
                      >
                        {tenant.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                      <a
                        href={liveStorefrontUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-xs text-[var(--sa-primary)] hover:underline inline-flex items-center gap-1 font-semibold truncate"
                      >
                        {tenant.slug} <ExternalLink size={10} />
                      </a>
                      <button
                        onClick={handleCopyLink}
                        className="text-[var(--text-muted)] hover:text-[var(--sa-primary)] transition p-0.5 shrink-0"
                        title="Copy live link"
                      >
                        {copied ? <Check size={11} className="text-[var(--sa-success)]" /> : <Copy size={11} />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  onClick={onClose}
                  className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--hover-bg)] hover:text-[var(--text-primary)] transition shrink-0"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Quick Actions Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 sm:mt-5">
                <button
                  onClick={() => onOpenPanel && onOpenPanel(tenant)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--sa-primary)]/30 bg-[var(--sa-primary-subtle)] py-2 px-2 text-xs font-semibold text-[var(--sa-primary)] hover:bg-[var(--sa-primary-subtle)] hover:opacity-90 transition"
                >
                  <Eye size={12} /> User Panel
                </button>

                <button
                  onClick={() => onImpersonate && onImpersonate(tenant)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] py-2 px-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--sa-primary)]/50 hover:text-[var(--sa-primary)] transition"
                >
                  <ArrowUpRight size={12} /> Impersonate
                </button>

                <button
                  onClick={() => onChangePlan && onChangePlan(tenant)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] py-2 px-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--sa-primary)]/50 hover:text-[var(--sa-primary)] transition capitalize"
                >
                  <Layers size={12} /> Plan ({tenant.plan || 'Starter'})
                </button>

                <button
                  onClick={() => onToggleStatus && onToggleStatus(tenant)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 px-2 text-xs font-semibold transition ${
                    isSuspended
                      ? 'border border-[var(--sa-success-border)] bg-[var(--sa-success-bg)] text-[var(--sa-success-text)] hover:bg-[var(--sa-success-bg)] hover:opacity-90'
                      : 'border border-[var(--sa-danger-border)] bg-[var(--sa-danger-bg)] text-[var(--sa-danger-text)] hover:bg-[var(--sa-danger-bg)] hover:opacity-90'
                  }`}
                >
                  <ShieldAlert size={12} /> {isSuspended ? 'Reactivate' : 'Suspend'}
                </button>
              </div>

              {/* Drawer Tabs Navigation */}
              <div className="flex border-b border-[var(--border-primary)] mt-4 -mb-4 sm:-mb-6 space-x-4 sm:space-x-6 overflow-x-auto no-scrollbar">
                {[
                  { id: 'overview', label: 'Overview & Usage' },
                  { id: 'settings', label: 'Branding & Info' },
                  { id: 'orders', label: 'Recent Orders' },
                  { id: 'audit', label: `Audit Trail (${tenantAuditLogs.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`pb-3 text-xs font-semibold tracking-wide transition border-b-2 -mb-px shrink-0 whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'border-[var(--sa-primary)] text-[var(--sa-primary)] font-bold'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tab Contents */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
              {/* TAB 1: Overview & Usage */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Quotas & Counts */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
                      Resource Usage & Allocation
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 shadow-xs">
                        <div className="text-[11px] text-[var(--text-muted)]">Total QR Tables</div>
                        <div className="text-xl sm:text-2xl font-black text-[var(--text-primary)] mt-1 tabular-nums">
                          {tenant.tableCount || 0}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] mt-0.5">Assigned dine-in stations</div>
                      </div>

                      <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 shadow-xs">
                        <div className="text-[11px] text-[var(--text-muted)]">Menu Food & Beverages</div>
                        <div className="text-xl sm:text-2xl font-black text-[var(--text-primary)] mt-1 tabular-nums">
                          {tenant.productCount || 0}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] mt-0.5">Active catalog items</div>
                      </div>
                    </div>
                  </div>

                  {/* Owner Credentials */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
                      Account Ownership
                    </h3>
                    <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-4 space-y-2.5 text-xs shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Owner Name:</span>
                        <span className="font-semibold text-[var(--text-primary)]">{tenant.ownerName || 'Unassigned'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Contact Email:</span>
                        <span className="font-mono text-[var(--text-secondary)]">{tenant.ownerEmail || 'Unassigned'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Tenant UUID:</span>
                        <span className="font-mono text-[10px] sm:text-[11px] text-[var(--text-muted)] truncate max-w-[200px]">{tenant.id}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Registration Date:</span>
                        <span className="text-[var(--text-secondary)]">{new Date(tenant.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Settings & Branding */}
              {activeTab === 'settings' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-4 space-y-3 text-xs shadow-xs">
                    <h4 className="font-bold text-[var(--text-primary)]">Storefront Appearance</h4>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">Theme Palette:</span>
                      <span className="font-semibold text-[var(--text-primary)] capitalize">{tenant.settings?.theme || 'Default Emerald'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">Plan:</span>
                      <span className="font-semibold text-[var(--text-primary)] capitalize">{tenant.plan || 'starter'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)]">Currency:</span>
                      <span className="font-semibold text-[var(--text-primary)]">{tenant.settings?.currency || 'INR'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Recent Orders */}
              {activeTab === 'orders' && (
                <div className="space-y-3">
                  {ordersLoading ? (
                    <div className="py-8 text-center text-xs text-[var(--text-muted)]">Loading recent orders...</div>
                  ) : recentOrders.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[var(--text-muted)]">No orders placed for this café yet.</div>
                  ) : (
                    recentOrders.map((ord) => (
                      <div
                        key={ord._id}
                        className="p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--hover-bg)] text-xs flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-[var(--text-primary)]">
                            #{ord.orderNumber || String(ord._id).slice(-6)} · {ord.tableNumber ? `Table ${ord.tableNumber}` : 'Counter / Takeaway'}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {Array.isArray(ord.items) ? ord.items.length : 0} items · {ord.createdAt ? new Date(ord.createdAt).toLocaleString() : ''}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-black text-[var(--sa-primary)] tabular-nums">
                            ₹{Number(ord.total || 0).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] capitalize">
                            {ord.paymentStatus || 'pending'} · {ord.orderStatus || 'pending'}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 4: Audit Trail */}
              {activeTab === 'audit' && (
                <div className="space-y-3">
                  {tenantAuditLogs.length === 0 ? (
                    <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                      No specific administrative events logged for this café yet.
                    </div>
                  ) : (
                    tenantAuditLogs.map((log) => (
                      <div
                        key={log._id || Math.random()}
                        className="p-3.5 rounded-xl border border-[var(--border-primary)] bg-[var(--hover-bg)] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[var(--sa-primary)]">{log.action}</span>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[var(--text-muted)] text-[11px]">
                          Actor: <span className="text-[var(--text-secondary)]">{log.actorEmail}</span>
                        </div>
                        {log.details?.reason && (
                          <div className="text-[var(--text-secondary)] italic text-[11px]">
                            Reason: "{log.details.reason}"
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-[var(--border-primary)] bg-[var(--hover-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span className="truncate">Tenant ID: <span className="font-mono text-[10px]">{tenant.id}</span></span>
              <button
                onClick={onClose}
                className="w-full sm:w-auto rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-4 py-2 font-semibold text-[var(--text-secondary)] hover:bg-[var(--hover-bg)] transition text-center"
              >
                Close Drawer
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  );
}
