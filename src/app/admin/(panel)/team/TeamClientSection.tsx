'use client';
import { useState } from 'react';
import type { TeamAuditLog, TeamInvitation, TeamMember } from '@/lib/team';
import type { AuthUser } from '@/lib/auth';
import type { Permission, Role } from '@/lib/rbac';
import ConfirmButton from '../ConfirmButton';
import { BTN_DARK, Card } from '../ui';
import {
  deleteMemberAction,
  deleteInvitationAction,
  inviteTeamMember,
  resendInvitationAction,
  revokeInvitationAction,
  toggleMemberStatusAction,
  updateMemberRoleAction,
} from '../../actions';

type Props = {
  currentUser: AuthUser;
  canManage: boolean;
  canInvite: boolean;
  members: TeamMember[];
  invitations: TeamInvitation[];
  auditLogs: TeamAuditLog[];
  roles: readonly Role[];
  roleLabels: Record<Role, string>;
  roleDescriptions: Record<Role, string>;
  defaultRolePermissions: Record<Exclude<Role, 'custom'>, Permission[]>;
  permissionGroups: { name: string; permissions: { key: Permission; label: string }[] }[];
};

export default function TeamClientSection({
  currentUser,
  canManage,
  canInvite,
  members,
  invitations,
  auditLogs,
  roles,
  roleLabels,
  roleDescriptions,
  defaultRolePermissions,
  permissionGroups,
}: Props) {
  const [tab, setTab] = useState<'members' | 'invitations' | 'audit'>('members');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role>('staff');
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(
    new Set(defaultRolePermissions.staff || [])
  );
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);

  const handleRoleChange = (newRole: Role) => {
    setSelectedRole(newRole);
    if (newRole !== 'custom' && newRole in defaultRolePermissions) {
      setSelectedPerms(new Set(defaultRolePermissions[newRole as Exclude<Role, 'custom'>]));
    }
  };

  const togglePermission = (perm: string) => {
    const next = new Set(selectedPerms);
    if (next.has(perm)) next.delete(perm);
    else next.add(perm);
    setSelectedPerms(next);
  };

  const openEditModal = (m: TeamMember) => {
    setEditingMember(m);
    setSelectedRole(m.role);
    setSelectedPerms(new Set(m.permissions || []));
  };

  const pendingInvites = invitations.filter((i) => i.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Top action bar & tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <nav className="flex gap-2" aria-label="Team Sections">
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
              tab === 'members'
                ? 'bg-ink text-white'
                : 'border border-line bg-white text-ink-2 hover:border-gold'
            }`}
          >
            Members ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('invitations')}
            className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
              tab === 'invitations'
                ? 'bg-ink text-white'
                : 'border border-line bg-white text-ink-2 hover:border-gold'
            }`}
          >
            Invitations ({pendingInvites.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
              tab === 'audit'
                ? 'bg-ink text-white'
                : 'border border-line bg-white text-ink-2 hover:border-gold'
            }`}
          >
            Audit Log ({auditLogs.length})
          </button>
        </nav>

        {canInvite && (
          <button
            type="button"
            onClick={() => {
              setSelectedRole('staff');
              setSelectedPerms(new Set(defaultRolePermissions.staff));
              setShowInviteModal(true);
            }}
            className={BTN_DARK}
          >
            + Invite Team Member
          </button>
        )}
      </div>

      {/* TAB 1: MEMBERS */}
      {tab === 'members' && (
        <Card title="Active Team Roster">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-muted">
                <tr>
                  <th className="py-2.5">Member</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Last Active</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {members.map((m) => {
                  const isSelf = currentUser.id === m.id;
                  const isOwner = m.role === 'owner';
                  // SuperAdmin (owner) can revoke access and remove any team member.
                  // Non-owner managers can only manage non-owners. No one can remove themselves.
                  const canManageMember = canManage && (currentUser.role === 'owner' || !isOwner) && !isSelf;
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-soft/50">
                      <td className="py-3">
                        <div className="font-semibold text-ink">{m.name}</div>
                        <div className="text-[12px] text-muted">{m.email}</div>
                      </td>
                      <td>
                        <span className="inline-flex rounded-full bg-sand/20 px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                          {roleLabels[m.role] || m.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            m.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-sale'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              m.status === 'active' ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                          />
                          {m.status === 'active' ? 'Active' : 'Access Revoked'}
                        </span>
                      </td>
                      <td className="text-[13px] text-muted">
                        {m.created_at ? m.created_at.slice(0, 10) : '—'}
                      </td>
                      <td className="text-[13px] text-muted">
                        {m.last_active_at ? m.last_active_at.slice(0, 16).replace('T', ' ') : 'Never'}
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canManageMember && (
                            <button
                              type="button"
                              onClick={() => openEditModal(m)}
                              className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-2 hover:border-gold"
                            >
                              Edit Role
                            </button>
                          )}
                          {canManageMember && (
                            <form action={toggleMemberStatusAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <input
                                type="hidden"
                                name="status"
                                value={m.status === 'active' ? 'suspended' : 'active'}
                              />
                              <ConfirmButton
                                message={
                                  m.status === 'active'
                                    ? `Revoke access for ${m.name}? They will lose access immediately and cannot sign in.`
                                    : `Restore access for ${m.name}?`
                                }
                                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                                  m.status === 'active'
                                    ? 'border-amber-500/40 bg-amber-50/50 text-amber-900 hover:bg-amber-100'
                                    : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {m.status === 'active' ? 'Revoke Access' : 'Restore Access'}
                              </ConfirmButton>
                            </form>
                          )}
                          {canManageMember && (
                            <form action={deleteMemberAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <ConfirmButton
                                message={`Are you sure you want to permanently remove ${m.name} from the team?`}
                                className="rounded-full border border-sale/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-sale hover:bg-sale/10"
                              >
                                Remove
                              </ConfirmButton>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!members.length && (
              <p className="py-6 text-center text-muted">No team members added yet.</p>
            )}
          </div>
        </Card>
      )}

      {/* TAB 2: INVITATIONS */}
      {tab === 'invitations' && (
        <Card title="Team Invitations">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-muted">
                <tr>
                  <th className="py-2.5">Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Sent</th>
                  <th>Expires</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {invitations.map((inv) => {
                  const statusColors: Record<string, string> = {
                    pending: 'bg-amber-100 text-amber-800',
                    accepted: 'bg-emerald-100 text-emerald-800',
                    expired: 'bg-gray-100 text-gray-700',
                    revoked: 'bg-red-100 text-sale',
                  };
                  return (
                    <tr key={inv.id} className="transition-colors hover:bg-soft/50">
                      <td className="py-3 font-semibold text-ink">{inv.email}</td>
                      <td>
                        <span className="inline-flex rounded-full bg-sand/20 px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                          {roleLabels[inv.role] || inv.role}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            statusColors[inv.status] || 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="text-[13px] text-muted">{inv.created_at.slice(0, 10)}</td>
                      <td className="text-[13px] text-muted">{inv.expires_at.slice(0, 10)}</td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canInvite && inv.status !== 'accepted' && (
                            <form action={resendInvitationAction}>
                              <input type="hidden" name="id" value={inv.id} />
                              <button
                                type="submit"
                                className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-gold"
                              >
                                Resend
                              </button>
                            </form>
                          )}
                          {canManage && inv.status === 'pending' && (
                            <form action={revokeInvitationAction}>
                              <input type="hidden" name="id" value={inv.id} />
                              <ConfirmButton
                                message={`Revoke invitation to ${inv.email}?`}
                                className="rounded-full border border-sale/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-sale hover:bg-sale/10"
                              >
                                Revoke
                              </ConfirmButton>
                            </form>
                          )}
                          {canManage && inv.status !== 'pending' && (
                            <form action={deleteInvitationAction}>
                              <input type="hidden" name="id" value={inv.id} />
                              <ConfirmButton
                                message={`Delete invitation record for ${inv.email}?`}
                                className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] font-semibold text-muted hover:border-sale hover:text-sale"
                              >
                                Delete
                              </ConfirmButton>
                            </form>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!invitations.length && (
              <p className="py-6 text-center text-muted">No invitations sent yet.</p>
            )}
          </div>
        </Card>
      )}

      {/* TAB 3: AUDIT LOG */}
      {tab === 'audit' && (
        <Card title="Team Activity & Security Audit Log">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-muted">
                <tr>
                  <th className="py-2.5">Date & Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target Email</th>
                  <th>IP Address</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="text-[13px] transition-colors hover:bg-soft/50">
                    <td className="py-2.5 font-mono text-muted">
                      {log.created_at.replace('T', ' ').slice(0, 16)}
                    </td>
                    <td className="font-semibold text-ink">{log.actor_email}</td>
                    <td>
                      <span className="font-mono text-[12px] font-medium text-gold-dark">
                        {log.action}
                      </span>
                    </td>
                    <td>{log.target_email}</td>
                    <td className="font-mono text-muted">{log.ip_address || '—'}</td>
                    <td className="max-w-[200px] truncate font-mono text-[11px] text-muted" title={log.details || ''}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!auditLogs.length && (
              <p className="py-6 text-center text-muted">No audit log entries found.</p>
            )}
          </div>
        </Card>
      )}

      {/* INVITE MEMBER MODAL */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-[650px] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-line pb-4">
              <div>
                <h3 className="font-display text-[24px] text-ink">Invite Team Member</h3>
                <p className="text-[13px] text-muted">
                  Send a secure email invitation to grant access to Khaddar Virsa Studio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="rounded-full p-2 text-muted hover:bg-soft hover:text-ink"
              >
                ✕
              </button>
            </div>

            <form
              action={inviteTeamMember}
              onSubmit={() => setShowInviteModal(false)}
              className="mt-5 space-y-5"
            >
              <div>
                <label className="label" htmlFor="inv-email">
                  Email Address *
                </label>
                <input
                  id="inv-email"
                  name="email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  className="field"
                />
              </div>

              <div>
                <label className="label" htmlFor="inv-role">
                  Role *
                </label>
                <select
                  id="inv-role"
                  name="role"
                  value={selectedRole}
                  onChange={(e) => handleRoleChange(e.target.value as Role)}
                  className="field"
                >
                  {roles.map((r) => (
                    <option key={r} value={r} disabled={r === 'owner' && currentUser.role !== 'owner'}>
                      {roleLabels[r]} {r === 'owner' && currentUser.role !== 'owner' ? '(Owner only)' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[12px] text-muted">{roleDescriptions[selectedRole]}</p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="label">Permissions</label>
                  <span className="text-[11px] text-muted">
                    {selectedRole === 'custom'
                      ? 'Select granular permissions'
                      : 'Presets configured for this role'}
                  </span>
                </div>

                <div className="space-y-4 rounded-2xl border border-line bg-paper p-4">
                  {permissionGroups.map((grp) => (
                    <div key={grp.name}>
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sand">
                        {grp.name}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {grp.permissions.map((p) => {
                          const checked = selectedRole === 'owner' || selectedPerms.has(p.key);
                          return (
                            <label
                              key={p.key}
                              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 text-[13px] transition ${
                                checked
                                  ? 'border-gold/60 bg-white font-medium text-ink'
                                  : 'border-line/60 bg-white/50 text-muted'
                              }`}
                            >
                              <input
                                type="checkbox"
                                name="permissions"
                                value={p.key}
                                checked={checked}
                                disabled={selectedRole === 'owner'}
                                onChange={() => togglePermission(p.key)}
                                className="h-4 w-4 rounded accent-gold"
                              />
                              <span>{p.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="rounded-full border border-line px-5 py-2 text-[13px] font-semibold text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button type="submit" className={BTN_DARK}>
                  Send Invitation Email
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT ROLE MODAL */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-[650px] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-line pb-4">
              <div>
                <h3 className="font-display text-[24px] text-ink">Edit Role & Permissions</h3>
                <p className="text-[13px] text-muted">{editingMember.name} ({editingMember.email})</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="rounded-full p-2 text-muted hover:bg-soft hover:text-ink"
              >
                ✕
              </button>
            </div>

            <form action={updateMemberRoleAction} className="mt-5 space-y-5">
              <input type="hidden" name="id" value={editingMember.id} />

              <div>
                <label className="label" htmlFor="edit-role">
                  Assigned Role *
                </label>
                <select
                  id="edit-role"
                  name="role"
                  value={selectedRole}
                  onChange={(e) => handleRoleChange(e.target.value as Role)}
                  className="field"
                >
                  {roles.map((r) => (
                    <option
                      key={r}
                      value={r}
                      disabled={r === 'owner' && currentUser.role !== 'owner'}
                    >
                      {roleLabels[r]} {r === 'owner' && currentUser.role !== 'owner' ? '(Owner only)' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[12px] text-muted">{roleDescriptions[selectedRole]}</p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="label">Granular Permissions</label>
                  <span className="text-[11px] text-muted">Toggle allowed actions for this user</span>
                </div>

                <div className="space-y-4 rounded-2xl border border-line bg-paper p-4">
                  {permissionGroups.map((grp) => (
                    <div key={grp.name}>
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sand">
                        {grp.name}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {grp.permissions.map((p) => {
                          const checked = selectedRole === 'owner' || selectedPerms.has(p.key);
                          return (
                            <label
                              key={p.key}
                              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 text-[13px] transition ${
                                checked
                                  ? 'border-gold/60 bg-white font-medium text-ink'
                                  : 'border-line/60 bg-white/50 text-muted'
                              }`}
                            >
                              <input
                                type="checkbox"
                                name="permissions"
                                value={p.key}
                                checked={checked}
                                disabled={selectedRole === 'owner'}
                                onChange={() => togglePermission(p.key)}
                                className="h-4 w-4 rounded accent-gold"
                              />
                              <span>{p.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="rounded-full border border-line px-5 py-2 text-[13px] font-semibold text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <button type="submit" className={BTN_DARK}>
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
