import { useEffect, useState } from 'react';
import { X, RefreshCw, ShieldAlert, Check } from 'lucide-react';
import CustomSelect from '../common/CustomSelect';
import { TERMINAL_OPTIONS } from './staffConstants';

const INITIAL_FORM = {
  name: '',
  email: '',
  phone: '',
  employeeId: '',
  avatarUrl: '',
  password: '',
  generateTempPassword: true,
  sendInvitation: true,
  mustChangePassword: true,
  status: 'active',
  role: 'cashier',
  branchId: '',
  accessibleBranches: [],
  terminals: ['pos'],
  permissions: [],
};

const generateLocalTempPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};

export default function StaffFormModal({
  isOpen,
  mode = 'create', // 'create' | 'edit'
  initialMember = null,
  cafeName = 'Café',
  branches = [],
  roles = [],
  permissionCatalog = [],
  sensitiveKeys = [],
  saving = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [confirmSensitive, setConfirmSensitive] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setConfirmSensitive(false);

    if (mode === 'edit' && initialMember) {
      const roleKey = initialMember.customRoleKey || initialMember.role || 'cashier';
      const branchId = initialMember.branchId?._id || initialMember.branchId || '';
      const extraBranches = (initialMember.accessibleBranches || []).map((b) => b?._id || b);
      setForm({
        name: initialMember.name || '',
        email: initialMember.email || '',
        phone: initialMember.phone || '',
        employeeId: initialMember.employeeId || '',
        avatarUrl: initialMember.avatarUrl || '',
        password: '',
        generateTempPassword: false,
        sendInvitation: false,
        mustChangePassword: Boolean(initialMember.mustChangePassword),
        status: initialMember.status || 'active',
        role: roleKey,
        branchId,
        accessibleBranches: extraBranches.length > 0 ? extraBranches : branchId ? [branchId] : [],
        terminals: Array.isArray(initialMember.terminals) ? initialMember.terminals : [],
        permissions: Array.isArray(initialMember.permissions) ? initialMember.permissions : [],
      });
    } else {
      const defaultRole = roles.find((r) => r.key === 'cashier') || roles[0];
      const mainBranch = branches.find((b) => b.isMain) || branches[0];
      setForm({
        ...INITIAL_FORM,
        role: defaultRole?.key || 'cashier',
        branchId: mainBranch?._id || '',
        accessibleBranches: mainBranch?._id ? [mainBranch._id] : [],
        terminals: defaultRole?.terminals || ['pos'],
        permissions: defaultRole?.permissions || [],
        password: generateLocalTempPassword(),
      });
    }
  }, [isOpen, mode, initialMember, roles, branches]);

  if (!isOpen) return null;

  const handleRoleChange = (nextRoleKey) => {
    const roleObj = roles.find((r) => r.key === nextRoleKey);
    setForm((prev) => ({
      ...prev,
      role: nextRoleKey,
      terminals: roleObj?.terminals ? [...roleObj.terminals] : prev.terminals,
      permissions: roleObj?.permissions ? [...roleObj.permissions] : prev.permissions,
    }));
  };

  const toggleBranch = (branchId) => {
    setForm((prev) => {
      const exists = prev.accessibleBranches.includes(branchId);
      const nextList = exists
        ? prev.accessibleBranches.filter((id) => id !== branchId)
        : [...prev.accessibleBranches, branchId];
      const nextPrimary = nextList.includes(prev.branchId) ? prev.branchId : nextList[0] || '';
      return { ...prev, branchId: nextPrimary, accessibleBranches: nextList };
    });
  };

  const toggleTerminal = (termKey) => {
    setForm((prev) => ({
      ...prev,
      terminals: prev.terminals.includes(termKey)
        ? prev.terminals.filter((t) => t !== termKey)
        : [...prev.terminals, termKey],
    }));
  };

  const togglePermission = (permKey) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(permKey)
        ? prev.permissions.filter((p) => p !== permKey)
        : [...prev.permissions, permKey],
    }));
  };

  const hasSensitiveChanges = () => {
    if (mode !== 'edit' || !initialMember) return false;
    const prevPerms = new Set(initialMember.permissions || []);
    const nextPerms = new Set(form.permissions || []);
    const addedSensitive = [...nextPerms].some((p) => !prevPerms.has(p) && sensitiveKeys.includes(p));
    const roleChanged = (initialMember.customRoleKey || initialMember.role) !== form.role;
    return addedSensitive || roleChanged;
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Full name is required.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'A valid email address is required.';
    }
    if (mode === 'create' && !form.generateTempPassword && !form.sendInvitation && form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    if (mode === 'create' && form.password && form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (submitType) => {
    if (!validate()) return;
    if (hasSensitiveChanges() && !confirmSensitive) {
      setConfirmSensitive(true);
      return;
    }

    const roleObj = roles.find((r) => r.key === form.role);
    const isCustomRole = roleObj && !roleObj.isSystem;

    onSubmit({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone.trim(),
      employeeId: form.employeeId.trim(),
      avatarUrl: form.avatarUrl.trim(),
      ...(mode === 'create' ? {
        password: form.password,
        generateTempPassword: form.generateTempPassword,
        sendInvitation: submitType === 'invite',
        mustChangePassword: form.mustChangePassword,
      } : {}),
      status: submitType === 'invite' && mode === 'create' ? 'invited' : form.status,
      role: isCustomRole ? 'staff' : form.role,
      customRoleKey: isCustomRole ? form.role : '',
      branchId: form.branchId || null,
      accessibleBranches: form.accessibleBranches,
      terminals: form.terminals,
      permissions: form.permissions,
    });
  };

  const groupedPermissions = permissionCatalog.reduce((acc, item) => {
    if (!acc[item.module]) acc[item.module] = [];
    acc[item.module].push(item);
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-espresso-950">
              {mode === 'create' ? 'Invite New Staff Member' : `Edit Employee · ${initialMember?.name}`}
            </h2>
            <p className="text-xs text-stone-500">
              Configure personal info, role, branch assignments, terminal access, and granular permissions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Personal Information */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Personal Information</h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Full Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Ananya Sharma"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none focus:ring-1 focus:ring-[#0F3D2E]"
                />
                {errors.name && <p className="mt-1 text-[11px] text-rose-600">{errors.name}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Email Address *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="ananya@velvetrosie.com"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none focus:ring-1 focus:ring-[#0F3D2E]"
                />
                {errors.email && <p className="mt-1 text-[11px] text-rose-600">{errors.email}</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Mobile Number</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none focus:ring-1 focus:ring-[#0F3D2E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Employee ID</label>
                <input
                  type="text"
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  placeholder="e.g. EMP-104"
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none focus:ring-1 focus:ring-[#0F3D2E]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-stone-700">Profile Image URL (Optional)</label>
                <input
                  type="url"
                  value={form.avatarUrl}
                  onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs focus:border-[#0F3D2E] focus:outline-none focus:ring-1 focus:ring-[#0F3D2E]"
                />
              </div>
            </div>
          </section>

          {/* Account Information */}
          <section className="space-y-3 border-t border-stone-100 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Account & Security</h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {mode === 'create' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-stone-700">Temporary Password *</label>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, password: generateLocalTempPassword(), generateTempPassword: true })}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D2E] hover:underline"
                    >
                      <RefreshCw size={11} />
                      <span>Generate</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 font-mono text-xs focus:border-[#0F3D2E] focus:outline-none focus:ring-1 focus:ring-[#0F3D2E]"
                  />
                  {errors.password && <p className="mt-1 text-[11px] text-rose-600">{errors.password}</p>}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Account Status</label>
                <CustomSelect
                  value={form.status}
                  onChange={(val) => setForm({ ...form, status: val })}
                  className="w-full"
                  options={[
                    { value: 'active', label: 'Active', dot: 'bg-emerald-500' },
                    { value: 'invited', label: 'Invited', dot: 'bg-amber-500' },
                    { value: 'pending_verification', label: 'Pending Verification', dot: 'bg-sky-500' },
                    { value: 'suspended', label: 'Suspended', dot: 'bg-rose-500' },
                    { value: 'inactive', label: 'Inactive', dot: 'bg-stone-400' },
                  ]}
                />
              </div>
            </div>

            {mode === 'create' && (
              <label className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.mustChangePassword}
                  onChange={(e) => setForm({ ...form, mustChangePassword: e.target.checked })}
                  className="rounded border-stone-300 text-[#0F3D2E] focus:ring-[#0F3D2E]"
                />
                <span>Force password change on first login</span>
              </label>
            )}
          </section>

          {/* Role & Branch Assignment */}
          <section className="space-y-3 border-t border-stone-100 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Role & Branch Assignment</h3>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Assigned Café</label>
                <input
                  type="text"
                  readOnly
                  value={cafeName}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Primary Role *</label>
                <CustomSelect
                  value={form.role}
                  onChange={(val) => handleRoleChange(val)}
                  className="w-full"
                  options={roles.map((r) => ({ value: r.key, label: r.name }))}
                />
              </div>
            </div>

            {branches.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Branch Access ({form.accessibleBranches.length} selected)
                </label>
                <div className="flex flex-wrap gap-2">
                  {branches.map((branch) => {
                    const selected = form.accessibleBranches.includes(branch._id);
                    const isPrimary = form.branchId === branch._id;
                    return (
                      <button
                        key={branch._id}
                        type="button"
                        onClick={() => toggleBranch(branch._id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'border-[#0F3D2E] bg-[#0F3D2E]/10 text-[#0F3D2E]'
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {selected && <Check size={12} />}
                        <span>{branch.name} ({branch.code})</span>
                        {isPrimary && <span className="rounded bg-[#0F3D2E] px-1 text-[9px] text-white">Primary</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Terminal Assignment */}
          <section className="space-y-2.5 border-t border-stone-100 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Terminal Access</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TERMINAL_OPTIONS.map((term) => {
                const active = form.terminals.includes(term.key);
                return (
                  <button
                    key={term.key}
                    type="button"
                    onClick={() => toggleTerminal(term.key)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    {active && <Check size={12} />}
                    <span>{term.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Granular Permissions */}
          <section className="space-y-3 border-t border-stone-100 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Granular Permissions ({form.permissions.length} enabled)
              </h3>
              <button
                type="button"
                onClick={() => handleRoleChange(form.role)}
                className="text-[11px] font-semibold text-[#0F3D2E] hover:underline"
              >
                Reset to role defaults
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.entries(groupedPermissions).map(([moduleName, items]) => (
                <div key={moduleName} className="rounded-2xl border border-stone-200 bg-stone-50/50 p-3 space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{moduleName}</div>
                  <div className="space-y-1.5">
                    {items.map((perm) => (
                      <label key={perm.key} className="flex items-start gap-2 text-xs text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.permissions.includes(perm.key)}
                          onChange={() => togglePermission(perm.key)}
                          className="mt-0.5 rounded border-stone-300 text-[#0F3D2E] focus:ring-[#0F3D2E]"
                        />
                        <span>
                          <span className="font-semibold text-stone-800">{perm.label}</span>
                          {perm.sensitive && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-800">
                              Sensitive
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {confirmSensitive && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <ShieldAlert size={18} className="shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">Confirm Sensitive Role / Permission Change</p>
                <p className="mt-0.5 text-amber-800">
                  You are changing this employee&apos;s role or granting sensitive permissions. Active sessions will be revoked. Click Save Changes again to confirm.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-stone-100 px-6 py-4 bg-stone-50/60">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50"
          >
            Cancel
          </button>
          {mode === 'create' ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit('create')}
                className="rounded-xl border border-[#0F3D2E] bg-white px-4 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-emerald-50 disabled:opacity-60"
              >
                {saving ? 'Creating...' : 'Create Employee'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit('invite')}
                className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold shadow-xs disabled:opacity-60"
              >
                {saving ? 'Sending...' : 'Send Invitation'}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSubmit('edit')}
              className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold shadow-xs disabled:opacity-60"
            >
              {saving ? 'Saving...' : confirmSensitive ? 'Confirm & Save Changes' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
