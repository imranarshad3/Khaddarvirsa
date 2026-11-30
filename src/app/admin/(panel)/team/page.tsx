import { requirePermission } from '@/lib/auth';
import { listInvitations, listTeamMembers, listAuditLogs } from '@/lib/team';
import {
  PERMISSION_GROUPS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  ROLES,
  DEFAULT_ROLE_PERMISSIONS,
} from '@/lib/rbac';
import { H1, Notice, type SP } from '../ui';
import TeamClientSection from './TeamClientSection';

export const metadata = { title: 'Team Management' };

export default async function TeamPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePermission('team.view');
  const sp = await searchParams;
  const { token, inviteEmail, error } = sp;

  const [members, invitations, auditLogs] = await Promise.all([
    listTeamMembers(),
    listInvitations(),
    listAuditLogs(40),
  ]);

  const canManage = user.role === 'owner' || user.permissions.includes('team.manage');
  const canInvite = user.role === 'owner' || user.permissions.includes('team.invite') || canManage;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <H1>Team Management</H1>
      </div>

      <Notice sp={sp} />

      {token && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950 shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-emerald-900">
                Invitation link generated for {inviteEmail ? <code>{inviteEmail}</code> : 'team member'}!
              </p>
              <p className="mt-1 text-[13px] text-emerald-800">
                An invitation email was sent. You can also copy and share this secure link directly:
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  readOnly
                  value={`${process.env.SITE_URL || ''}/admin/invitation/${token}`}
                  className="field w-full max-w-[550px] bg-white font-mono text-[13px] text-ink select-all"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-6 rounded-2xl border border-sale/30 bg-sale/10 p-4 text-sale">
          {error}
        </div>
      )}

      {/* Main client component containing Tabs (Members, Invitations, Audit Log) and Invite modal */}
      <TeamClientSection
        currentUser={user}
        canManage={canManage}
        canInvite={canInvite}
        members={members}
        invitations={invitations}
        auditLogs={auditLogs}
        roles={ROLES}
        roleLabels={ROLE_LABELS}
        roleDescriptions={ROLE_DESCRIPTIONS}
        defaultRolePermissions={DEFAULT_ROLE_PERMISSIONS}
        permissionGroups={PERMISSION_GROUPS}
      />
    </>
  );
}
