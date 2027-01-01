import { Clock, Mail, Phone, Shield, MapPin, Monitor, LogOut, Send, Ban } from 'lucide-react';
import Drawer from '../common/Drawer';
import { STATUS_STYLE_MAP, TERMINAL_LABELS, formatAuditEvent, getRoleDisplay } from './staffConstants';

const formatDateTime = (value) => {
  if (!value) return 'Never';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export default function StaffDetailsDrawer({
  isOpen,
  loading = false,
  member = null,
  activity = [],
  cafeName = 'Café',
  roles = [],
  onClose,
  onRevokeSessions,
  onResendInvite,
  onRevokeInvite,
}) {
  if (!isOpen) return null;

  const statusKey = member?.status || (member?.active === false ? 'inactive' : 'active');
  const statusStyle = STATUS_STYLE_MAP[statusKey] || STATUS_STYLE_MAP.active;
  const roleInfo = getRoleDisplay(member, roles);

  const branches =
    member?.accessibleBranches?.length > 0
      ? member.accessibleBranches
      : member?.branchId
      ? [member.branchId]
      : [];

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={member ? member.name : 'Employee Details'}
      subtitle={member ? `${roleInfo.label} · ${member.email}` : 'Loading profile...'}
      footer={
        member && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {statusKey === 'invited' && (
                <>
                  <button
                    type="button"
                    onClick={() => onResendInvite?.(member)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-theme-border bg-theme-surface px-3 py-1.5 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-elevated"
                  >
                    <Send size={13} />
                    <span>Resend Invitation</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRevokeInvite?.(member)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-theme-danger-border bg-theme-danger-bg px-3 py-1.5 text-xs font-semibold text-theme-danger-text hover:brightness-95"
                  >
                    <Ban size={13} />
                    <span>Revoke Invite</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onRevokeSessions?.(member)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-theme-warning-border bg-theme-warning-bg px-3 py-1.5 text-xs font-semibold text-theme-warning-text hover:brightness-95"
              >
                <LogOut size={13} />
                <span>Revoke Sessions</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-theme-border px-4 py-1.5 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated"
            >
              Close
            </button>
          </div>
        )
      }
    >
      {loading || !member ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-24 rounded-2xl bg-theme-surface-elevated" />
          <div className="h-32 rounded-2xl bg-theme-surface-elevated" />
          <div className="h-40 rounded-2xl bg-theme-surface-elevated" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Employee Profile */}
          <div className="rounded-2xl border border-theme-border bg-theme-background p-4 space-y-3">
            <div className="flex items-center gap-3.5">
              {member.avatarUrl ? (
                <img
                  src={member.avatarUrl}
                  alt={member.name}
                  className="h-14 w-14 rounded-2xl object-cover border border-theme-border"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-theme-primary font-display text-lg font-bold text-theme-primary-foreground">
                  {member.name?.charAt(0)?.toUpperCase() || 'S'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-display text-base font-bold text-theme-text-primary truncate">{member.name}</h4>
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.pill}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                    {statusStyle.label}
                  </span>
                </div>
                {member.employeeId && (
                  <p className="text-xs font-mono text-theme-text-secondary mt-0.5">ID: {member.employeeId}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-2 border-t border-theme-divider text-xs text-theme-text-secondary sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Mail size={13} className="text-theme-text-muted" />
                <span className="truncate font-mono">{member.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={13} className="text-theme-text-muted" />
                <span>{member.phone || 'Not provided'}</span>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Clock size={13} className="text-theme-text-muted" />
                <span>Joined: {formatDateTime(member.joiningDate || member.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Work Information */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary">Work Information</h4>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-theme-text-muted block">Assigned Café</span>
                <span className="font-semibold text-theme-text-primary">{cafeName}</span>
              </div>
              <div>
                <span className="text-theme-text-muted block">Current Role</span>
                <span className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${roleInfo.badge}`}>
                  {roleInfo.label}
                </span>
              </div>
              <div>
                <span className="text-theme-text-muted block mb-1">Assigned Branches</span>
                <div className="flex flex-wrap gap-1.5">
                  {branches.length > 0 ? (
                    branches.map((b, idx) => (
                      <span key={b?._id || idx} className="inline-flex items-center gap-1 rounded-lg bg-theme-surface-elevated px-2 py-0.5 text-[11px] font-semibold text-theme-text-primary">
                        <MapPin size={10} />
                        {b?.name ? `${b.name} (${b.code})` : String(b)}
                      </span>
                    ))
                  ) : (
                    <span className="text-theme-text-secondary">All café branches</span>
                  )}
                </div>
              </div>
              <div>
                <span className="text-theme-text-muted block mb-1">Assigned Terminals</span>
                <div className="flex flex-wrap gap-1.5">
                  {(member.terminals || []).length > 0 ? (
                    member.terminals.map((term) => (
                      <span key={term} className="inline-flex items-center gap-1 rounded-lg bg-theme-primary-subtle border border-theme-primary-border px-2 py-0.5 text-[11px] font-semibold text-theme-primary-text">
                        <Monitor size={10} />
                        {TERMINAL_LABELS[term] || term}
                      </span>
                    ))
                  ) : (
                    <span className="text-theme-text-secondary">None assigned</span>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-theme-divider">
              <span className="text-xs text-theme-text-muted block mb-1.5">Assigned Permissions ({(member.permissions || []).length})</span>
              <div className="flex flex-wrap gap-1.5">
                {(member.permissions || []).map((perm) => (
                  <span key={perm} className="inline-flex items-center gap-1 rounded-md bg-theme-surface-elevated px-2 py-0.5 font-mono text-[10px] font-semibold text-theme-text-primary">
                    <Shield size={10} className="text-theme-primary-text" />
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Activity Information */}
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary">Activity & Sessions</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-theme-text-muted block">Last Login</span>
                <span className="font-semibold text-theme-text-primary">{formatDateTime(member.lastLoginAt)}</span>
              </div>
              <div>
                <span className="text-theme-text-muted block">Last Active</span>
                <span className="font-semibold text-theme-text-primary">{formatDateTime(member.lastActiveAt)}</span>
              </div>
              <div>
                <span className="text-theme-text-muted block">Total Login Sessions</span>
                <span className="font-semibold text-theme-text-primary tabular-nums">{member.loginCount || 0}</span>
              </div>
              <div>
                <span className="text-theme-text-muted block">Created By</span>
                <span className="font-semibold text-theme-text-primary">{member.createdBy?.name || member.createdBy?.email || 'System'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-theme-text-muted block">Last Updated By</span>
                <span className="font-semibold text-theme-text-primary">{member.updatedBy?.name || member.updatedBy?.email || '—'}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-theme-divider space-y-2">
              <span className="text-xs font-semibold text-theme-text-secondary block">Recent Activity History</span>
              {activity.length === 0 ? (
                <p className="text-xs text-theme-text-muted italic">No recorded activity events yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {activity.map((ev) => (
                    <div key={ev._id} className="rounded-xl border border-theme-divider bg-theme-background px-3 py-2 text-xs">
                      <p className="font-medium text-theme-text-primary">{formatAuditEvent(ev)}</p>
                      <span className="text-[10px] text-theme-text-muted">{formatDateTime(ev.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
