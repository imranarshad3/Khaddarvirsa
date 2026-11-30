import { cookies } from 'next/headers';
import { requirePermission } from '@/lib/auth';
import { INVITE_COOKIE, listInvitations, listTeamMembers, listAuditLogs } from '@/lib/team';
import { siteUrl } from '@/lib/settings';
import {
  PERMISSION_GROUPS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  ROLES,
  DEFAULT_ROLE_PERMISSIONS,
} from '@/lib/rbac';
import { H1, Notice, type SP } from '../ui';
import TeamClientSection from './TeamClientSection';
import CopyLink from './CopyLink';

export const metadata = { title: 'Team Management' };

export default async function TeamPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePermission('team.view');
  const sp = await searchParams;
  const { error } = sp;
  // The invite link travels in a short-lived cookie, never in the URL (see stashInviteLink in admin/actions).
  const raw = sp.invite ? (await cookies()).get(INVITE_COOKIE)?.value : undefined;
  let invite: { token: string; email: string; emailed: boolean } | null = null;
  if (raw) {
    try {
      const p = JSON.parse(raw);
      if (typeof p?.token === 'string' && typeof p?.email === 'string') {
        invite = { token: p.token, email: p.email, emailed: Boolean(p.emailed) };
      }
    } catch { /* stale or hand-edited cookie: just skip the banner */ }
  }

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

      {invite && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-emerald-950 shadow-sm"
        >
          <p className="font-semibold text-emerald-900">
            Invitation created for <code>{invite.email}</code>
          </p>
          <p className="mt-1 text-[13px] text-emerald-800">
            {invite.emailed
              ? 'The invitation email has been sent. You can also copy the link and share it directly:'
              : 'Email sending is not configured on this site, so copy this link and send it to them yourself:'}
          </p>
          <CopyLink url={`${siteUrl()}/admin/invitation/${invite.token}`} />
          <p className="mt-2 text-[12px] text-emerald-700">
            Anyone with this link can join the team, so share it privately. It expires in 7 days.
          </p>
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
