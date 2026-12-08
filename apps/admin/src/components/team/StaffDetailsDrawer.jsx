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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    <Send size={13} />
                    <span>Resend Invitation</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRevokeInvite?.(member)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Ban size={13} />
                    <span>Revoke Invite</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onRevokeSessions?.(member)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <LogOut size={13} />
                <span>Revoke Sessions</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 px-4 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
            >
              Close
            </button>
          </div>
        )
      }
    >
      {loading || !member ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-24 rounded-2xl bg-stone-100" />
          <div className="h-32 rounded-2xl bg-stone-100" />
          <div className="h-40 rounded-2xl bg-stone-100" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Employee Profile */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-4 space-y-3">
            <div className="flex items-center gap-3.5">
              {member.avatarUrl ? (
                <img
                  src={member.avatarUrl}
                  alt={member.name}
                  className="h-14 w-14 rounded-2xl object-cover border border-stone-200"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0F3D2E] font-display text-lg font-bold text-white">
                  {member.name?.charAt(0)?.toUpperCase() || 'S'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-display text-base font-bold text-stone-900 truncate">{member.name}</h4>
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.pill}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
                    {statusStyle.label}
                  </span>
                </div>
                {member.employeeId && (
                  <p className="text-xs font-mono text-stone-500 mt-0.5">ID: {member.employeeId}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-2 border-t border-stone-200/70 text-xs text-stone-600 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Mail size={13} className="text-stone-400" />
                <span className="truncate font-mono">{member.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={13} className="text-stone-400" />
                <span>{member.phone || 'Not provided'}</span>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Clock size={13} className="text-stone-400" />
                <span>Joined: {formatDateTime(member.joiningDate || member.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Work Information */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">Work Information</h4>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-stone-400 block">Assigned Café</span>
                <span className="font-semibold text-stone-900">{cafeName}</span>
              </div>
              <div>
                <span className="text-stone-400 block">Current Role</span>
                <span className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${roleInfo.badge}`}>
                  {roleInfo.label}
                </span>
              </div>
              <div>
                <span className="text-stone-400 block mb-1">Assigned Branches</span>
                <div className="flex flex-wrap gap-1.5">
                  {branches.length > 0 ? (
                    branches.map((b, idx) => (
                      <span key={b?._id || idx} className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                        <MapPin size={10} />
                        {b?.name ? `${b.name} (${b.code})` : String(b)}
                      </span>
                    ))
                  ) : (
                    <span className="text-stone-500">All café branches</span>
                  )}
                </div>
              </div>
              <div>
                <span className="text-stone-400 block mb-1">Assigned Terminals</span>
                <div className="flex flex-wrap gap-1.5">
                  {(member.terminals || []).length > 0 ? (
                    member.terminals.map((term) => (
                      <span key={term} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        <Monitor size={10} />
                        {TERMINAL_LABELS[term] || term}
                      </span>
                    ))
                  ) : (
                    <span className="text-stone-500">None assigned</span>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100">
              <span className="text-xs text-stone-400 block mb-1.5">Assigned Permissions ({(member.permissions || []).length})</span>
              <div className="flex flex-wrap gap-1.5">
                {(member.permissions || []).map((perm) => (
                  <span key={perm} className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                    <Shield size={10} className="text-[#0F3D2E]" />
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Activity Information */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">Activity & Sessions</h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-stone-400 block">Last Login</span>
                <span className="font-semibold text-stone-800">{formatDateTime(member.lastLoginAt)}</span>
              </div>
              <div>
                <span className="text-stone-400 block">Last Active</span>
                <span className="font-semibold text-stone-800">{formatDateTime(member.lastActiveAt)}</span>
              </div>
              <div>
                <span className="text-stone-400 block">Total Login Sessions</span>
                <span className="font-semibold text-stone-800 tabular-nums">{member.loginCount || 0}</span>
              </div>
              <div>
                <span className="text-stone-400 block">Created By</span>
                <span className="font-semibold text-stone-800">{member.createdBy?.name || member.createdBy?.email || 'System'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-stone-400 block">Last Updated By</span>
                <span className="font-semibold text-stone-800">{member.updatedBy?.name || member.updatedBy?.email || '—'}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-stone-100 space-y-2">
              <span className="text-xs font-semibold text-stone-600 block">Recent Activity History</span>
              {activity.length === 0 ? (
                <p className="text-xs text-stone-400 italic">No recorded activity events yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {activity.map((ev) => (
                    <div key={ev._id} className="rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2 text-xs">
                      <p className="font-medium text-stone-800">{formatAuditEvent(ev)}</p>
                      <span className="text-[10px] text-stone-400">{formatDateTime(ev.createdAt)}</span>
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
