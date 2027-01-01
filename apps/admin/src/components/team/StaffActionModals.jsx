import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, KeyRound, ShieldAlert, X } from 'lucide-react';
import CustomSelect from '../common/CustomSelect';
import { TERMINAL_OPTIONS } from './staffConstants';

export function ChangeRoleModal({ isOpen, member, roles = [], saving, onClose, onConfirm }) {
  const [roleKey, setRoleKey] = useState('manager');
  const [preserveCustom, setPreserveCustom] = useState(false);

  useEffect(() => {
    if (isOpen && member) {
      setRoleKey(member.customRoleKey || member.role || 'manager');
      setPreserveCustom(Boolean(member.customPermissions));
    }
  }, [isOpen, member]);

  if (!isOpen || !member) return null;

  const selectedRole = roles.find((r) => r.key === roleKey);
  const isCustomRole = selectedRole && !selectedRole.isSystem;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--theme-modal-overlay)' }}
    >
      <div className="w-full max-w-md rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-theme-text-primary">Change Employee Role</h3>
            <p className="text-xs text-theme-text-secondary">{member.name} ({member.email})</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-theme-text-muted hover:bg-theme-surface-elevated">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-theme-text-secondary">New Role</label>
            <CustomSelect
              value={roleKey}
              onChange={(val) => setRoleKey(val)}
              className="w-full"
              options={roles.map((r) => ({ value: r.key, label: r.name }))}
            />
          </div>

          {member.customPermissions && (
            <label className="flex items-center gap-2 text-xs text-theme-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={preserveCustom}
                onChange={(e) => setPreserveCustom(e.target.checked)}
                className="rounded border-theme-border-strong text-theme-primary accent-[var(--theme-primary)]"
              />
              <span>Preserve explicitly customized permissions</span>
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-theme-divider">
          <button type="button" onClick={onClose} className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onConfirm({
              role: isCustomRole ? 'staff' : roleKey,
              customRoleKey: isCustomRole ? roleKey : '',
              preserveCustomPermissions: preserveCustom,
            })}
            className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {saving ? 'Updating...' : 'Confirm Role Change'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ManagePermissionsModal({ isOpen, member, permissionCatalog = [], sensitiveKeys = [], saving, onClose, onConfirm }) {
  const [permissions, setPermissions] = useState([]);
  const [terminals, setTerminals] = useState([]);
  const [confirmSensitive, setConfirmSensitive] = useState(false);

  useEffect(() => {
    if (isOpen && member) {
      setPermissions([...(member.permissions || [])]);
      setTerminals([...(member.terminals || [])]);
      setConfirmSensitive(false);
    }
  }, [isOpen, member]);

  if (!isOpen || !member) return null;

  const togglePerm = (key) => {
    setPermissions((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  };

  const toggleTerm = (key) => {
    setTerminals((prev) => (prev.includes(key) ? prev.filter((t) => t !== key) : [...prev, key]));
  };

  const handleSave = () => {
    const prevSet = new Set(member.permissions || []);
    const addedSensitive = permissions.some((p) => !prevSet.has(p) && sensitiveKeys.includes(p));
    if (addedSensitive && !confirmSensitive) {
      setConfirmSensitive(true);
      return;
    }
    onConfirm({ permissions, terminals });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--theme-modal-overlay)' }}
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-theme-border bg-theme-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-theme-divider px-6 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-theme-text-primary">Manage Permissions · {member.name}</h3>
            <p className="text-xs text-theme-text-secondary">Changes enforce immediately and refresh active employee sessions.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-theme-text-muted hover:bg-theme-surface-elevated">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-theme-text-secondary">Terminal Access</h4>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TERMINAL_OPTIONS.map((term) => {
                const active = terminals.includes(term.key);
                return (
                  <button
                    key={term.key}
                    type="button"
                    onClick={() => toggleTerm(term.key)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      active ? 'border-theme-primary bg-theme-primary text-theme-primary-foreground' : 'border-theme-border bg-theme-background text-theme-text-secondary'
                    }`}
                  >
                    {active && <Check size={12} />}
                    <span>{term.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-theme-text-secondary">Granular Permissions</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {permissionCatalog.map((perm) => (
                <label key={perm.key} className="flex items-start gap-2 rounded-xl border border-theme-border bg-theme-background p-2.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permissions.includes(perm.key)}
                    onChange={() => togglePerm(perm.key)}
                    className="mt-0.5 rounded border-theme-border-strong text-theme-primary accent-[var(--theme-primary)]"
                  />
                  <div>
                    <span className="font-semibold text-theme-text-primary">{perm.label}</span>
                    {perm.sensitive && (
                      <span className="ml-1.5 rounded bg-theme-warning-bg border border-theme-warning-border px-1 py-0.5 text-[9px] font-bold text-theme-warning-text">Sensitive</span>
                    )}
                    <p className="text-[11px] text-theme-text-secondary">{perm.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {confirmSensitive && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-3.5 text-xs text-theme-warning-text">
              <ShieldAlert size={16} className="shrink-0 text-theme-warning" />
              <span>You are granting sensitive permissions. Click Confirm & Save to apply.</span>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-theme-divider bg-theme-background px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-theme-border bg-theme-surface px-4 py-2 text-xs font-semibold text-theme-text-secondary">
            Cancel
          </button>
          <button type="button" disabled={saving} onClick={handleSave} className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold">
            {saving ? 'Saving...' : confirmSensitive ? 'Confirm & Save' : 'Save Permissions'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordModal({ isOpen, member, saving, generatedPassword, onClose, onConfirm }) {
  const [customPassword, setCustomPassword] = useState('');
  const [useGenerated, setUseGenerated] = useState(true);
  const [mustChange, setMustChange] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCustomPassword('');
      setUseGenerated(true);
      setMustChange(true);
      setCopied(false);
    }
  }, [isOpen]);

  if (!isOpen || !member) return null;

  const handleCopy = () => {
    if (!generatedPassword) return;
    navigator.clipboard?.writeText(generatedPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--theme-modal-overlay)' }}
    >
      <div className="w-full max-w-md rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-theme-primary-subtle text-theme-primary-text">
              <KeyRound size={18} />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-theme-text-primary">Reset Staff Password</h3>
              <p className="text-xs text-theme-text-secondary">{member.name}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-theme-text-muted hover:bg-theme-surface-elevated">
            <X size={18} />
          </button>
        </div>

        {generatedPassword ? (
          <div className="space-y-3">
            <p className="text-xs text-theme-text-secondary">
              Temporary password generated and active sessions revoked. Share this securely with {member.name}:
            </p>
            <div className="flex items-center justify-between rounded-xl border border-theme-primary-border bg-theme-primary-subtle px-3.5 py-2.5">
              <span className="font-mono text-sm font-bold text-theme-primary-text">{generatedPassword}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg bg-theme-surface px-2.5 py-1 text-xs font-semibold text-theme-primary-text border border-theme-primary-border"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="flex justify-end pt-2">
              <button type="button" onClick={onClose} className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold">
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-xs text-theme-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={useGenerated}
                onChange={(e) => setUseGenerated(e.target.checked)}
                className="rounded border-theme-border-strong text-theme-primary accent-[var(--theme-primary)]"
              />
              <span>Auto-generate secure temporary password</span>
            </label>

            {!useGenerated && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-theme-text-secondary">New Password *</label>
                <input
                  type="password"
                  minLength={8}
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg px-3 py-2 text-xs text-theme-text-primary focus:border-theme-primary focus:outline-none"
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-xs text-theme-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={mustChange}
                onChange={(e) => setMustChange(e.target.checked)}
                className="rounded border-theme-border-strong text-theme-primary accent-[var(--theme-primary)]"
              />
              <span>Require password change on next login</span>
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-theme-divider">
              <button type="button" onClick={onClose} className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || (!useGenerated && customPassword.length < 8)}
                onClick={() => onConfirm({
                  generateTempPassword: useGenerated,
                  newPassword: useGenerated ? '' : customPassword,
                  mustChangePassword: mustChange,
                })}
                className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {saving ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function DeleteStaffModal({ isOpen, member, roleLabel, saving, onClose, onConfirm }) {
  if (!isOpen || !member) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--theme-modal-overlay)' }}
    >
      <div className="w-full max-w-md rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-theme-danger-bg text-theme-danger-text border border-theme-danger-border">
            <AlertTriangle size={20} />
          </div>
          <div className="flex-1">
            <h3 className="font-display text-base font-bold text-theme-text-primary">
              Are you sure you want to remove this employee?
            </h3>
            <p className="mt-1 text-xs text-theme-text-secondary">
              Active sessions and terminal access will be revoked immediately. Historical orders, payments, and audit trails are preserved.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-theme-text-muted hover:bg-theme-surface-elevated">
            <X size={18} />
          </button>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-background p-3.5 text-xs space-y-1">
          <div><span className="text-theme-text-muted">Employee Name:</span> <strong className="text-theme-text-primary">{member.name}</strong></div>
          <div><span className="text-theme-text-muted">Email:</span> <span className="font-mono text-theme-text-secondary">{member.email}</span></div>
          <div><span className="text-theme-text-muted">Current Role:</span> <strong className="text-theme-text-primary">{roleLabel}</strong></div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onConfirm}
            className="rounded-xl bg-theme-danger px-4 py-2 text-xs font-semibold text-white hover:brightness-95 disabled:opacity-60"
          >
            {saving ? 'Removing...' : 'Confirm Removal'}
          </button>
        </div>
      </div>
    </div>
  );
}
