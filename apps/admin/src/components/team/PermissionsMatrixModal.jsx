import { useEffect, useState } from 'react';
import { X, CheckCircle2, XCircle, Plus, ShieldAlert, Save } from 'lucide-react';

export default function PermissionsMatrixModal({
  isOpen,
  roles = [],
  permissionCatalog = [],
  sensitiveKeys = [],
  saving = false,
  onClose,
  onSaveRole,
  onCreateRole,
}) {
  const [draftRoles, setDraftRoles] = useState([]);
  const [dirtyRoleIds, setDirtyRoleIds] = useState(new Set());
  const [confirmSensitive, setConfirmSensitive] = useState(false);
  const [showNewRole, setShowNewRole] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({ name: '', description: '' });

  useEffect(() => {
    if (!isOpen) return;
    setDraftRoles(roles.map((r) => ({ ...r, permissions: [...(r.permissions || [])] })));
    setDirtyRoleIds(new Set());
    setConfirmSensitive(false);
    setShowNewRole(false);
  }, [isOpen, roles]);

  if (!isOpen) return null;

  const togglePermission = (roleId, roleKey, permKey) => {
    if (roleKey === 'owner') return;
    setDraftRoles((prev) =>
      prev.map((r) => {
        if (r._id !== roleId) return r;
        const has = r.permissions.includes(permKey);
        return {
          ...r,
          permissions: has ? r.permissions.filter((p) => p !== permKey) : [...r.permissions, permKey],
        };
      })
    );
    setDirtyRoleIds((prev) => new Set(prev).add(roleId));
  };

  const handleSaveAll = async () => {
    const changed = draftRoles.filter((r) => dirtyRoleIds.has(r._id) && r.key !== 'owner');
    if (changed.length === 0) {
      onClose();
      return;
    }

    const touchedSensitive = changed.some((draft) => {
      const orig = roles.find((r) => r._id === draft._id);
      const origSet = new Set(orig?.permissions || []);
      return draft.permissions.some((p) => !origSet.has(p) && sensitiveKeys.includes(p));
    });

    if (touchedSensitive && !confirmSensitive) {
      setConfirmSensitive(true);
      return;
    }

    for (const role of changed) {
      await onSaveRole(role._id, {
        permissions: role.permissions,
        terminals: role.terminals,
      });
    }
    setDirtyRoleIds(new Set());
    setConfirmSensitive(false);
  };

  const handleCreateCustomRole = async (e) => {
    e.preventDefault();
    if (!newRoleForm.name.trim()) return;
    await onCreateRole({
      name: newRoleForm.name.trim(),
      description: newRoleForm.description.trim(),
      permissions: ['pos.create_order'],
      terminals: ['staff'],
    });
    setNewRoleForm({ name: '', description: '' });
    setShowNewRole(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-espresso-950">
              Staff Role Permissions Matrix
            </h2>
            <p className="text-xs text-stone-500">
              Click any permission cell to customize role capabilities. Owner permissions remain locked for security.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewRole((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <Plus size={14} />
              <span>Custom Role</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Optional Custom Role Form */}
        {showNewRole && (
          <form onSubmit={handleCreateCustomRole} className="flex flex-wrap items-end gap-3 border-b border-stone-100 bg-stone-50/70 px-6 py-3.5">
            <div className="min-w-[180px] flex-1">
              <label className="mb-1 block text-[11px] font-semibold text-stone-600">Role Name *</label>
              <input
                type="text"
                required
                value={newRoleForm.name}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
                placeholder="e.g. Shift Supervisor"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
            <div className="min-w-[220px] flex-[2]">
              <label className="mb-1 block text-[11px] font-semibold text-stone-600">Description</label>
              <input
                type="text"
                value={newRoleForm.description}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
                placeholder="Capabilities summary..."
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs focus:border-[#0F3D2E] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary rounded-xl px-4 py-1.5 text-xs font-semibold"
            >
              Add Role
            </button>
          </form>
        )}

        {/* Matrix Table */}
        <div className="flex-1 overflow-auto p-6">
          <div className="overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="sticky left-0 z-10 bg-stone-50/95 px-4 py-3 min-w-[220px]">Permission</th>
                  {draftRoles.map((role) => (
                    <th key={role._id || role.key} className="px-3 py-3 text-center whitespace-nowrap">
                      <span className="block text-stone-800">{role.name}</span>
                      {dirtyRoleIds.has(role._id) && (
                        <span className="text-[9px] font-semibold text-amber-600">Modified</span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {permissionCatalog.map((perm) => (
                  <tr key={perm.key} className="hover:bg-stone-50/60">
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 border-r border-stone-100">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-stone-900">{perm.label}</span>
                        {perm.sensitive && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                            Sensitive
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-stone-400">{perm.key}</span>
                    </td>
                    {draftRoles.map((role) => {
                      const enabled = role.key === 'owner' || role.permissions.includes(perm.key);
                      const locked = role.key === 'owner';
                      return (
                        <td key={`${role.key}-${perm.key}`} className="px-3 py-3 text-center">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => togglePermission(role._id, role.key, perm.key)}
                            title={locked ? 'Owner has full access' : `Toggle ${perm.label} for ${role.name}`}
                            className={`inline-flex items-center justify-center rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              enabled
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-stone-50 text-stone-400 border border-stone-200 hover:bg-stone-100'
                            } ${locked ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                          >
                            {enabled ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {confirmSensitive && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <ShieldAlert size={18} className="shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">Confirm Sensitive Permission Changes</p>
                <p className="mt-0.5 text-amber-800">
                  Saving will immediately update affected role permissions and refresh active employee sessions. Click Confirm & Save to apply.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-stone-100 bg-stone-50/60 px-6 py-4">
          <span className="text-xs text-stone-500">
            {dirtyRoleIds.size > 0
              ? `${dirtyRoleIds.size} role(s) modified`
              : 'All matrix permissions up to date'}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50"
            >
              Close
            </button>
            {dirtyRoleIds.size > 0 && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveAll}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold shadow-xs"
              >
                <Save size={14} />
                <span>{saving ? 'Saving...' : confirmSensitive ? 'Confirm & Save Matrix' : 'Save Matrix Changes'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
