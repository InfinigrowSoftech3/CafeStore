import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus, Search, Key, ChevronDown, ChevronUp, Clock, MoreVertical,
  Eye, Edit3, Shield, KeyRound, UserCheck, UserX, Trash2, Send, LogOut,
  Users, AlertTriangle, RefreshCw, ChevronLeft, ChevronRight, ArrowUpDown,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import CustomSelect from '../components/common/CustomSelect';
import StaffFormModal from '../components/team/StaffFormModal';
import StaffDetailsDrawer from '../components/team/StaffDetailsDrawer';
import PermissionsMatrixModal from '../components/team/PermissionsMatrixModal';
import {
  ChangeRoleModal,
  DeleteStaffModal,
  ManagePermissionsModal,
  ResetPasswordModal,
} from '../components/team/StaffActionModals';
import {
  STATUS_STYLE_MAP,
  TERMINAL_LABELS,
  formatAuditEvent,
  getRoleDisplay,
} from '../components/team/staffConstants';

const FILTER_PILLS = [
  { id: 'all', label: 'All Staff', type: 'all' },
  { id: 'status:active', label: 'Active', type: 'status', value: 'active' },
  { id: 'status:suspended', label: 'Suspended', type: 'status', value: 'suspended' },
  { id: 'status:invited', label: 'Invited', type: 'status', value: 'invited' },
  { id: 'role:owner', label: 'Owner', type: 'role', value: 'owner' },
  { id: 'role:manager', label: 'Manager', type: 'role', value: 'manager' },
  { id: 'role:cashier', label: 'Cashier', type: 'role', value: 'cashier' },
  { id: 'role:kitchen', label: 'Kitchen / Barista', type: 'role', value: 'kitchen' },
  { id: 'role:waiter', label: 'Waiter', type: 'role', value: 'waiter' },
];

export default function TeamPage() {
  const { user: currentUser } = useAuth();
  const tenant = useTenant();

  const [staffList, setStaffList] = useState([]);
  const [branches, setBranches] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissionCatalog, setPermissionCatalog] = useState([]);
  const [sensitiveKeys, setSensitiveKeys] = useState([]);
  const [events, setEvents] = useState([]);

  const [loading, setLoading] = useState(true);
  const [staffError, setStaffError] = useState('');
  const [saving, setSaving] = useState(false);

  // Staff filters, search, sorting, pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activePill, setActivePill] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('asc');
  const [staffPage, setStaffPage] = useState(1);
  const [staffPagination, setStaffPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  // Actions menu state (portal-positioned so table overflow never clips it)
  const [menuState, setMenuState] = useState(null);
  const portalMenuRef = useRef(null);
  const openMenuId = menuState?.member?._id || null;
  const setOpenMenuId = (val) => {
    if (!val) setMenuState(null);
  };

  // Modals & Drawers
  const [formModal, setFormModal] = useState({ open: false, mode: 'create', member: null });
  const [detailsDrawer, setDetailsDrawer] = useState({ open: false, loading: false, member: null, activity: [] });
  const [showMatrixModal, setShowMatrixModal] = useState(false);
  const [roleModalMember, setRoleModalMember] = useState(null);
  const [permModalMember, setPermModalMember] = useState(null);
  const [resetPwdState, setResetPwdState] = useState({ member: null, generatedPassword: '' });
  const [deleteMember, setDeleteMember] = useState(null);

  // Audit log pagination & filters
  const [expandedEventId, setExpandedEventId] = useState(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPages, setAuditPages] = useState(0);
  const [auditFilters, setAuditFilters] = useState({
    action: '',
    actorEmail: '',
    startDate: '',
    endDate: '',
  });

  const cafeDisplayName =
    tenant?.name && tenant.name !== 'Café'
      ? tenant.name
      : currentUser?.tenantName || 'Café';

  // Close row actions dropdown on outside click, Escape, or scroll/resize
  useEffect(() => {
    if (!menuState) return undefined;
    const handleOutsideClick = (event) => {
      if (portalMenuRef.current?.contains(event.target)) return;
      if (event.target.closest?.('[data-staff-menu-trigger]')) return;
      setMenuState(null);
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setMenuState(null);
    };
    const handleViewportChange = () => setMenuState(null);

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [menuState]);

  const handleToggleRowMenu = (event, member) => {
    if (openMenuId === member._id) {
      setMenuState(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 340 && rect.top > spaceBelow;
    setMenuState({
      member,
      openUpward,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
      right: Math.max(12, window.innerWidth - rect.right),
    });
  };

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setStaffPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadMetadata = useCallback(async () => {
    const [branchesRes, rolesRes, permsRes] = await Promise.all([
      api.get('/branches').catch(() => ({ data: { branches: [] } })),
      api.get('/roles').catch(() => ({ data: { roles: [] } })),
      api.get('/permissions').catch(() => ({ data: { permissions: [], sensitiveKeys: [] } })),
    ]);
    setBranches(branchesRes.data?.branches || []);
    setRoles(rolesRes.data?.roles || []);
    setPermissionCatalog(permsRes.data?.permissions || []);
    setSensitiveKeys(permsRes.data?.sensitiveKeys || []);
  }, []);

  const loadStaff = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setStaffError('');
    try {
      const pillObj = FILTER_PILLS.find((p) => p.id === activePill) || FILTER_PILLS[0];
      const params = new URLSearchParams({
        page: String(staffPage),
        limit: '15',
        sortBy,
        sortOrder,
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (pillObj.type === 'status') params.set('status', pillObj.value);
      if (pillObj.type === 'role') params.set('role', pillObj.value);

      const { data } = await api.get(`/staff?${params.toString()}`);
      setStaffList(data.staff || data.users || []);
      setStaffPagination(
        data.pagination || { page: staffPage, limit: 15, total: (data.users || []).length, totalPages: 1 }
      );
    } catch (error) {
      const msg = error.message || 'Unable to load staff directory';
      setStaffError(msg);
      toast.error(msg, { id: 'staff-load-error' });
    } finally {
      setLoading(false);
    }
  }, [activePill, debouncedSearch, sortBy, sortOrder, staffPage]);

  const loadAudit = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        page: String(auditPage),
        limit: '25',
        ...auditFilters,
      });
      const { data } = await api.get(`/audit-logs?${params.toString()}`);
      setEvents(data.events || []);
      setAuditTotal(data.pagination?.total || 0);
      setAuditPages(data.pagination?.totalPages || data.pagination?.pages || 0);
    } catch {
      // Non-critical
    }
  }, [auditPage, auditFilters]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const refreshAll = async () => {
    await Promise.all([loadStaff({ silent: true }), loadAudit()]);
  };

  // CREATE / UPDATE handler
  const handleSaveStaffForm = async (payload) => {
    setSaving(true);
    try {
      if (formModal.mode === 'create') {
        const { data } = await api.post('/staff', payload);
        if (data?.temporaryPassword) {
          toast.success(`Employee created. Temporary password: ${data.temporaryPassword}`, { duration: 6000 });
        } else if (payload.sendInvitation) {
          toast.success(
            data?.emailDelivery?.sent
              ? 'Invitation created and emailed to staff member.'
              : 'Staff invitation created (email relay not configured; share temp password).'
          );
        } else {
          toast.success('Employee account created successfully.');
        }
      } else if (formModal.member?._id) {
        await api.put(`/staff/${formModal.member._id}`, payload);
        toast.success('Employee details updated successfully.');
      }
      setFormModal({ open: false, mode: 'create', member: null });
      await refreshAll();
    } catch (error) {
      toast.error(error.message || 'Unable to save employee');
    } finally {
      setSaving(false);
    }
  };

  // READ details handler
  const openStaffDetails = async (member) => {
    setOpenMenuId(null);
    setDetailsDrawer({ open: true, loading: true, member, activity: [] });
    try {
      const { data } = await api.get(`/staff/${member._id}`);
      setDetailsDrawer({
        open: true,
        loading: false,
        member: data.staff || data.user || member,
        activity: data.activity || [],
      });
    } catch (error) {
      toast.error(error.message || 'Unable to load employee details');
      setDetailsDrawer((prev) => ({ ...prev, loading: false }));
    }
  };

  // CHANGE ROLE handler
  const handleConfirmRoleChange = async (payload) => {
    if (!roleModalMember) return;
    setSaving(true);
    try {
      await api.put(`/staff/${roleModalMember._id}/role`, payload);
      toast.success(`Role updated for ${roleModalMember.name}.`);
      setRoleModalMember(null);
      await refreshAll();
    } catch (error) {
      toast.error(error.message || 'Unable to update role');
    } finally {
      setSaving(false);
    }
  };

  // MANAGE PERMISSIONS handler
  const handleConfirmPermissions = async (payload) => {
    if (!permModalMember) return;
    setSaving(true);
    try {
      await api.put(`/staff/${permModalMember._id}/permissions`, payload);
      toast.success(`Permissions updated for ${permModalMember.name}.`);
      setPermModalMember(null);
      await refreshAll();
    } catch (error) {
      toast.error(error.message || 'Unable to update permissions');
    } finally {
      setSaving(false);
    }
  };

  // STATUS TOGGLE (Suspend / Activate)
  const handleStatusChange = async (member, nextStatus) => {
    setOpenMenuId(null);
    try {
      await api.patch(`/staff/${member._id}/status`, { status: nextStatus });
      toast.success(
        nextStatus === 'suspended'
          ? `${member.name} has been suspended.`
          : `${member.name} is now active.`
      );
      await refreshAll();
    } catch (error) {
      toast.error(error.message || 'Unable to update status');
    }
  };

  // RESET PASSWORD handler
  const handleResetPassword = async (payload) => {
    if (!resetPwdState.member) return;
    setSaving(true);
    try {
      const { data } = await api.post(`/staff/${resetPwdState.member._id}/reset-password`, payload);
      toast.success(`Password reset for ${resetPwdState.member.name}.`);
      if (data?.temporaryPassword) {
        setResetPwdState((prev) => ({ ...prev, generatedPassword: data.temporaryPassword }));
      } else {
        setResetPwdState({ member: null, generatedPassword: '' });
      }
      await loadAudit();
    } catch (error) {
      toast.error(error.message || 'Unable to reset password');
    } finally {
      setSaving(false);
    }
  };

  // RESEND / REVOKE INVITATION & REVOKE SESSIONS
  const handleResendInvitation = async (member) => {
    setOpenMenuId(null);
    try {
      const { data } = await api.post(`/staff/${member._id}/resend-invitation`);
      toast.success(
        data?.emailSent
          ? `Invitation re-sent to ${member.email}.`
          : `New invitation generated for ${member.email}.`
      );
      await refreshAll();
    } catch (error) {
      toast.error(error.message || 'Unable to resend invitation');
    }
  };

  const handleRevokeInvitation = async (member) => {
    setOpenMenuId(null);
    try {
      await api.post(`/staff/${member._id}/revoke-invitation`);
      toast.success(`Invitation revoked for ${member.name}.`);
      setDetailsDrawer({ open: false, loading: false, member: null, activity: [] });
      await refreshAll();
    } catch (error) {
      toast.error(error.message || 'Unable to revoke invitation');
    }
  };

  const handleRevokeSessions = async (member) => {
    setOpenMenuId(null);
    try {
      await api.post(`/staff/${member._id}/revoke-sessions`);
      toast.success(`All active sessions revoked for ${member.name}.`);
      await loadAudit();
    } catch (error) {
      toast.error(error.message || 'Unable to revoke sessions');
    }
  };

  // DELETE STAFF handler
  const handleDeleteStaff = async () => {
    if (!deleteMember) return;
    setSaving(true);
    try {
      await api.delete(`/staff/${deleteMember._id}`);
      toast.success(`${deleteMember.name} has been removed.`);
      setDeleteMember(null);
      await refreshAll();
    } catch (error) {
      toast.error(error.message || 'Unable to remove employee');
    } finally {
      setSaving(false);
    }
  };

  // MATRIX ROLE UPDATE / CREATE
  const handleSaveRoleMatrix = async (roleId, payload) => {
    setSaving(true);
    try {
      await api.put(`/roles/${roleId}`, payload);
      toast.success('Role permissions saved.');
      await Promise.all([loadMetadata(), refreshAll()]);
    } catch (error) {
      toast.error(error.message || 'Unable to update role matrix');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomRole = async (payload) => {
    setSaving(true);
    try {
      await api.post('/roles', payload);
      toast.success(`Custom role "${payload.name}" created.`);
      await Promise.all([loadMetadata(), loadAudit()]);
    } catch (error) {
      toast.error(error.message || 'Unable to create custom role');
    } finally {
      setSaving(false);
    }
  };

  const handleAuditFilterChange = (key, value) => {
    setAuditFilters((current) => ({ ...current, [key]: value }));
    setAuditPage(1);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Page Header */}
      <PageHeader
        title="Team & Security Audit"
        subtitle="Staff access permissions, barista roles, and human-readable operational security trails."
        breadcrumbs={[
          { label: 'Admin', to: '/team' },
          { label: 'Team & Security' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMatrixModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3.5 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated shadow-xs transition"
            >
              <Key size={14} className="text-theme-text-secondary" />
              <span>View Permissions Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => setFormModal({ open: true, mode: 'create', member: null })}
              className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs"
            >
              <Plus size={15} />
              <span>Invite Staff</span>
            </button>
          </div>
        }
      />

      {/* Staff Accounts Table */}
      <div className="rounded-3xl border border-theme-border bg-theme-surface shadow-xs overflow-visible">
        <div className="p-5 border-b border-theme-divider space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-theme-text-primary">
                Active Team Members ({staffPagination.total ?? staffList.length})
              </h3>
              <p className="text-xs text-theme-text-secondary">
                Manage employee profiles, branch assignments, terminal access, and security permissions.
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px]">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-theme-text-muted" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search name, email, ID, phone..."
                  className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg pl-9 pr-3 py-1.5 text-xs text-theme-text-primary placeholder:text-theme-text-muted focus:border-theme-primary focus:outline-none"
                />
              </div>

              <div className="inline-flex items-center gap-1.5">
                <CustomSelect
                  value={sortBy}
                  onChange={(val) => {
                    setSortBy(val);
                    setStaffPage(1);
                  }}
                  icon={ArrowUpDown}
                  title="Sort staff by"
                  className="bg-theme-surface border-theme-border text-theme-text-secondary min-w-[165px]"
                  options={[
                    { value: 'createdAt', label: 'Default Order' },
                    { value: 'name', label: 'Sort: Name' },
                    { value: 'joiningDate', label: 'Sort: Joining Date' },
                    { value: 'role', label: 'Sort: Role' },
                    { value: 'lastLoginAt', label: 'Sort: Last Login' },
                  ]}
                />
                <button
                  type="button"
                  onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                  className="inline-flex h-[38px] items-center justify-center rounded-xl border border-theme-border bg-theme-surface px-2.5 text-[11px] font-bold uppercase tracking-wider text-theme-primary-text shadow-2xs transition hover:border-theme-primary-border hover:bg-theme-primary-subtle"
                  title="Toggle sort direction"
                >
                  {sortOrder}
                </button>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {FILTER_PILLS.map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => { setActivePill(pill.id); setStaffPage(1); }}
                className={`whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  activePill === pill.id
                    ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                    : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-5 space-y-3" aria-label="Loading team members">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-theme-surface-muted" />
            ))}
          </div>
        ) : staffError ? (
          <div className="p-8 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-theme-danger-bg text-theme-danger-text">
              <AlertTriangle size={20} />
            </div>
            <p className="text-sm font-semibold text-theme-text-primary">{staffError}</p>
            <button
              type="button"
              onClick={() => loadStaff()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-theme-primary hover:bg-theme-primary-hover px-4 py-2 text-xs font-semibold text-theme-primary-foreground"
            >
              <RefreshCw size={13} />
              <span>Retry</span>
            </button>
          </div>
        ) : staffList.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching staff members"
              description="Try clearing your search filters or invite a new employee to your café team."
            />
          </div>
        ) : (
          <div className="overflow-x-auto touch-scroll">
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="border-b border-theme-border bg-theme-surface-elevated font-bold uppercase tracking-wider text-theme-text-muted">
                <tr>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role & Access</th>
                  <th className="py-3 px-4">Assigned Branch</th>
                  <th className="py-3 px-4">Assigned Terminal</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-divider">
                {staffList.map((member) => {
                  const roleInfo = getRoleDisplay(member, roles);
                  const statusKey = member.status || (member.active === false ? 'inactive' : 'active');
                  const statusStyle = STATUS_STYLE_MAP[statusKey] || STATUS_STYLE_MAP.active;
                  const primaryBranch = member.branchId?.name
                    ? `${member.branchId.name} (${member.branchId.code})`
                    : member.accessibleBranches?.[0]?.name
                    ? `${member.accessibleBranches[0].name} (${member.accessibleBranches[0].code})`
                    : 'All Branches';
                  const extraBranchCount =
                    (member.accessibleBranches?.length || 0) > 1
                      ? ` +${member.accessibleBranches.length - 1}`
                      : '';
                  const terminals = member.terminals || [];

                  return (
                    <tr key={member._id} className="hover:bg-theme-surface-elevated transition">
                      {/* 1. Member */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {member.avatarUrl ? (
                            <img
                              src={member.avatarUrl}
                              alt={member.name}
                              className="h-9 w-9 shrink-0 rounded-xl object-cover border border-theme-border"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-theme-primary font-display text-xs font-bold text-theme-primary-foreground shadow-2xs">
                              {member.name?.charAt(0)?.toUpperCase() || 'S'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openStaffDetails(member)}
                              className="font-bold text-theme-text-primary hover:text-theme-primary-text text-left block truncate"
                            >
                              {member.name}
                            </button>
                            <div className="flex items-center gap-1.5 text-[10px] text-theme-text-muted">
                              {member.employeeId && <span className="font-mono">{member.employeeId}</span>}
                              {member.phone && <span>{member.phone}</span>}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Email */}
                      <td className="py-3.5 px-4 font-mono text-theme-text-secondary">
                        {member.email}
                      </td>

                      {/* 3. Role & Access */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${roleInfo.badge}`}>
                          {roleInfo.label}
                        </span>
                      </td>

                      {/* 4. Assigned Branch */}
                      <td className="py-3.5 px-4 text-theme-text-secondary font-medium whitespace-nowrap">
                        {primaryBranch}
                        {extraBranchCount && (
                          <span className="ml-1 rounded bg-theme-surface-muted px-1.5 py-0.5 text-[10px] font-bold text-theme-text-secondary">
                            {extraBranchCount}
                          </span>
                        )}
                      </td>

                      {/* 5. Assigned Terminal */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {terminals.length > 0 ? (
                            terminals.map((term) => (
                              <span
                                key={term}
                                className="whitespace-nowrap rounded-md border border-theme-primary-border bg-theme-primary-subtle px-1.5 py-0.5 text-[10px] font-semibold text-theme-primary-text"
                              >
                                {TERMINAL_LABELS[term] || term}
                              </span>
                            ))
                          ) : (
                            <span className="text-theme-text-muted">—</span>
                          )}
                        </div>
                      </td>

                      {/* 6. Status */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.pill}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                          {statusStyle.label}
                        </span>
                      </td>

                      {/* 7. Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          data-staff-menu-trigger="true"
                          aria-label={`Actions for ${member.name}`}
                          aria-expanded={openMenuId === member._id}
                          onClick={(e) => handleToggleRowMenu(e, member)}
                          className={`inline-flex items-center justify-center rounded-xl border p-1.5 transition ${
                            openMenuId === member._id
                              ? 'border-theme-primary bg-theme-primary/10 text-theme-primary-text'
                              : 'border-theme-border bg-theme-surface text-theme-text-secondary hover:bg-theme-surface-muted hover:text-theme-text-primary'
                          }`}
                        >
                          <MoreVertical size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Staff Table Pagination */}
        {(staffPagination.totalPages || 1) > 1 && (
          <div className="flex items-center justify-between border-t border-theme-divider px-5 py-3 text-xs text-theme-text-secondary">
            <span>
              Page <strong className="text-theme-text-primary">{staffPagination.page}</strong> of{' '}
              <strong className="text-theme-text-primary">{staffPagination.totalPages}</strong> · {staffPagination.total} employees
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={staffPagination.page <= 1}
                onClick={() => setStaffPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-theme-border px-3 py-1 font-semibold disabled:opacity-40"
              >
                <ChevronLeft size={13} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={staffPagination.page >= staffPagination.totalPages}
                onClick={() => setStaffPage((p) => Math.min(staffPagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-theme-border px-3 py-1 font-semibold disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Security Audit Log */}
      <div className="rounded-3xl border border-theme-border bg-theme-surface shadow-xs p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-theme-text-primary">
            Security Audit Trail & Timeline
          </h3>
          <p className="text-xs text-theme-text-secondary">
            Tamper-evident logs of logins, role & permission updates, suspensions, password resets, and operational changes.
          </p>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap gap-2.5 pb-2 border-b border-theme-divider">
          <div className="relative flex-1 min-w-[200px] group">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted group-focus-within:text-theme-primary-text pointer-events-none transition-colors" />
            <input
              type="text"
              placeholder="Search action or keyword..."
              value={auditFilters.action}
              onChange={(e) => handleAuditFilterChange('action', e.target.value)}
              className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg pl-10 pr-3 py-2 text-xs text-theme-text-primary placeholder:text-theme-text-muted focus:border-theme-primary focus:outline-none focus:ring-2 focus:ring-theme-primary/20 transition"
            />
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="text"
              placeholder="Filter by staff email..."
              value={auditFilters.actorEmail}
              onChange={(e) => handleAuditFilterChange('actorEmail', e.target.value)}
              className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-text-primary placeholder:text-theme-text-muted focus:border-theme-primary focus:outline-none focus:ring-2 focus:ring-theme-primary/20 transition"
            />
          </div>
          {(auditFilters.action || auditFilters.actorEmail) && (
            <button
              type="button"
              onClick={() => { setAuditFilters({ action: '', actorEmail: '', startDate: '', endDate: '' }); setAuditPage(1); }}
              className="rounded-xl border border-theme-border bg-theme-surface px-3 py-1.5 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated"
            >
              Clear Filters
            </button>
          )}
        </div>

        {/* Human-readable timeline */}
        <div className="space-y-2.5">
          {events.length === 0 ? (
            <div className="py-8 text-center text-xs text-theme-text-muted italic">
              No audit events found matching filters.
            </div>
          ) : (
            events.map((event) => {
              const sentence = formatAuditEvent(event);
              const isExpanded = expandedEventId === event._id;

              return (
                <div
                  key={event._id}
                  className="rounded-2xl border border-theme-border bg-theme-surface-elevated p-3.5 transition hover:border-theme-border-strong"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-theme-surface text-theme-text-secondary border border-theme-border shadow-2xs">
                        <Clock size={13} />
                      </span>
                      <p className="text-xs font-semibold text-theme-text-primary leading-snug">
                        {sentence}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-theme-text-muted self-end sm:self-auto shrink-0">
                      <span>{new Date(event.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                      {(event.details || event.previousValue || event.newValue) && (
                        <button
                          type="button"
                          onClick={() => setExpandedEventId(isExpanded ? null : event._id)}
                          className="flex items-center gap-0.5 text-theme-text-secondary hover:text-theme-text-primary"
                          title="Inspect event details"
                        >
                          <span>{isExpanded ? 'Hide' : 'Details'}</span>
                          {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-2.5 pt-2 border-t border-theme-divider">
                      <pre className="rounded-xl bg-theme-surface p-2.5 text-[10px] text-theme-text-secondary font-mono overflow-x-auto border border-theme-border">
                        {JSON.stringify(
                          {
                            action: event.action,
                            details: event.details,
                            ...(event.previousValue ? { previousValue: event.previousValue } : {}),
                            ...(event.newValue ? { newValue: event.newValue } : {}),
                          },
                          null,
                          2
                        )}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Audit Pagination */}
        {auditPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-theme-divider text-xs text-theme-text-secondary">
            <span>Showing Page {auditPage} of {auditPages} · {auditTotal} total logged events</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={auditPage <= 1}
                onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-theme-border bg-theme-surface px-3 py-1 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={auditPage >= auditPages}
                onClick={() => setAuditPage((p) => Math.min(auditPages, p + 1))}
                className="rounded-lg border border-theme-border bg-theme-surface px-3 py-1 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modals & Drawers */}
      <StaffFormModal
        isOpen={formModal.open}
        mode={formModal.mode}
        initialMember={formModal.member}
        cafeName={cafeDisplayName}
        branches={branches}
        roles={roles}
        permissionCatalog={permissionCatalog}
        sensitiveKeys={sensitiveKeys}
        saving={saving}
        onClose={() => setFormModal({ open: false, mode: 'create', member: null })}
        onSubmit={handleSaveStaffForm}
      />

      <StaffDetailsDrawer
        isOpen={detailsDrawer.open}
        loading={detailsDrawer.loading}
        member={detailsDrawer.member}
        activity={detailsDrawer.activity}
        cafeName={cafeDisplayName}
        roles={roles}
        onClose={() => setDetailsDrawer({ open: false, loading: false, member: null, activity: [] })}
        onRevokeSessions={handleRevokeSessions}
        onResendInvite={handleResendInvitation}
        onRevokeInvite={handleRevokeInvitation}
      />

      <PermissionsMatrixModal
        isOpen={showMatrixModal}
        roles={roles}
        permissionCatalog={permissionCatalog}
        sensitiveKeys={sensitiveKeys}
        saving={saving}
        onClose={() => setShowMatrixModal(false)}
        onSaveRole={handleSaveRoleMatrix}
        onCreateRole={handleCreateCustomRole}
      />

      <ChangeRoleModal
        isOpen={Boolean(roleModalMember)}
        member={roleModalMember}
        roles={roles}
        saving={saving}
        onClose={() => setRoleModalMember(null)}
        onConfirm={handleConfirmRoleChange}
      />

      <ManagePermissionsModal
        isOpen={Boolean(permModalMember)}
        member={permModalMember}
        permissionCatalog={permissionCatalog}
        sensitiveKeys={sensitiveKeys}
        saving={saving}
        onClose={() => setPermModalMember(null)}
        onConfirm={handleConfirmPermissions}
      />

      <ResetPasswordModal
        isOpen={Boolean(resetPwdState.member)}
        member={resetPwdState.member}
        generatedPassword={resetPwdState.generatedPassword}
        saving={saving}
        onClose={() => setResetPwdState({ member: null, generatedPassword: '' })}
        onConfirm={handleResetPassword}
      />

      <DeleteStaffModal
        isOpen={Boolean(deleteMember)}
        member={deleteMember}
        roleLabel={deleteMember ? getRoleDisplay(deleteMember, roles).label : ''}
        saving={saving}
        onClose={() => setDeleteMember(null)}
        onConfirm={handleDeleteStaff}
      />

      {menuState && typeof document !== 'undefined' && createPortal(
        (() => {
          const member = menuState.member;
          const statusKey = member.status || (member.active === false ? 'inactive' : 'active');
          const isSuspended = statusKey === 'suspended' || statusKey === 'inactive';
          const isSelf = currentUser && String(currentUser.id || currentUser._id) === String(member._id);

          return (
            <div
              ref={portalMenuRef}
              role="menu"
              aria-label={`Actions for ${member.name}`}
              style={{
                position: 'fixed',
                top: menuState.top,
                bottom: menuState.bottom,
                right: menuState.right,
              }}
              className="z-[60] max-h-[calc(100vh-24px)] w-52 overflow-y-auto rounded-2xl border border-theme-border bg-theme-surface p-1.5 text-left shadow-2xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => openStaffDetails(member)}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary"
              >
                <Eye size={13} />
                <span>View Details</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  setFormModal({ open: true, mode: 'edit', member });
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary"
              >
                <Edit3 size={13} />
                <span>Edit Staff</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  setRoleModalMember(member);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary"
              >
                <Users size={13} />
                <span>Change Role</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  setPermModalMember(member);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary"
              >
                <Shield size={13} />
                <span>Manage Permissions</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpenMenuId(null);
                  setResetPwdState({ member, generatedPassword: '' });
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary"
              >
                <KeyRound size={13} />
                <span>Reset Password</span>
              </button>

              {statusKey === 'invited' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleResendInvitation(member)}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary"
                >
                  <Send size={13} />
                  <span>Resend Invitation</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => handleRevokeSessions(member)}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary"
              >
                <LogOut size={13} />
                <span>Revoke Sessions</span>
              </button>

              {!isSelf && (
                <>
                  <div className="my-1 border-t border-theme-divider" />
                  {isSuspended ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleStatusChange(member, 'active')}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-theme-success-text hover:bg-theme-success-bg"
                    >
                      <UserCheck size={13} />
                      <span>Activate Account</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleStatusChange(member, 'suspended')}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-theme-warning-text hover:bg-theme-warning-bg"
                    >
                      <UserX size={13} />
                      <span>Suspend Account</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenuId(null);
                      setDeleteMember(member);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-theme-danger-text hover:bg-theme-danger-bg"
                  >
                    <Trash2 size={13} />
                    <span>Delete Staff</span>
                  </button>
                </>
              )}
            </div>
          );
        })(),
        document.body
      )}
    </div>
  );
}
