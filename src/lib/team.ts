import 'server-only';
import crypto from 'node:crypto';
import { db, tx, type Db } from './db';
import type { Role } from './rbac';
import { getSettings, siteUrl } from './settings';

export type TeamMember = {
  id: number;
  name: string;
  email: string;
  role: Role;
  permissions: string[];
  status: 'active' | 'suspended';
  invited_by: number | null;
  created_at: string;
  updated_at: string;
  last_active_at: string | null;
};

export type TeamInvitation = {
  id: number;
  email: string;
  role: Role;
  permissions: string[];
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  invited_by: number | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

export type TeamAuditLog = {
  id: number;
  actor_id: string;
  actor_email: string;
  action: string;
  target_email: string;
  details: string | null;
  ip_address: string | null;
  created_at: string;
};

/* ---------------- Crypto & Password Utilities ---------------- */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = (stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
}

export function generateInvitationToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
}

/* ---------------- Audit Logging ---------------- */

export async function logTeamAction(
  entry: {
    actorId: string | number;
    actorEmail: string;
    action: string;
    targetEmail: string;
    details?: Record<string, unknown> | null;
    ipAddress?: string | null;
  },
  d: Db = db()
) {
  try {
    await d.prepare(`INSERT INTO team_audit_logs (actor_id, actor_email, action, target_email, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?)`).run(
      String(entry.actorId),
      entry.actorEmail,
      entry.action,
      entry.targetEmail,
      entry.details ? JSON.stringify(entry.details) : null,
      entry.ipAddress || null
    );
  } catch (err) {
    console.error('Failed to log team action:', err);
  }
}

export async function listAuditLogs(limit = 100): Promise<TeamAuditLog[]> {
  const rows = (await db()
    .prepare('SELECT * FROM team_audit_logs ORDER BY id DESC LIMIT ?')
    .all(limit)) as TeamAuditLog[];
  return rows;
}

/* ---------------- Email Dispatch ---------------- */

export async function sendInvitationEmail(email: string, role: string, rawToken: string) {
  const s = await getSettings();
  const inviteUrl = `${siteUrl()}/admin/invitation/${rawToken}`;
  const storeName = s.store_name || 'Khaddar Virsa';

  const subject = `You've been invited to join ${storeName} Studio`;
  const text = [
    `Salam,`,
    ``,
    `You have been invited to join the ${storeName} team as a ${role}.`,
    ``,
    `Click the link below to accept your invitation and set up your account:`,
    inviteUrl,
    ``,
    `This invitation link is valid for 7 days.`,
    ``,
    `If you did not expect this invitation, you can safely ignore this email.`,
    ``,
    `Warm regards,`,
    `${storeName} Management`,
  ].join('\n');

  if (process.env.RESEND_API_KEY) {
    const fromEmail = process.env.ORDER_EMAIL_FROM || `${storeName} <onboarding@resend.dev>`;
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from: fromEmail, to: email, subject, text }),
      });
      if (!res.ok) {
        console.error('Resend team invite failed:', res.status, await res.text());
      }
    } catch (e) {
      console.error('sendInvitationEmail network error:', e);
    }
  } else {
    // In dev / unconfigured environments:
    console.info(`[TEAM INVITE] To: ${email} | Role: ${role} | URL: ${inviteUrl}`);
  }
}

/* ---------------- Invitation Management ---------------- */

export async function listInvitations(): Promise<TeamInvitation[]> {
  // Automatically flag expired invitations
  await db()
    .prepare("UPDATE team_invitations SET status = 'expired', updated_at = datetime('now') WHERE status = 'pending' AND expires_at < datetime('now')")
    .run();

  const rows = (await db()
    .prepare('SELECT * FROM team_invitations ORDER BY id DESC')
    .all()) as (Omit<TeamInvitation, 'permissions'> & { permissions: string })[];

  return rows.map((r) => ({
    ...r,
    permissions: JSON.parse(r.permissions || '[]'),
  }));
}

export async function createInvitation(opts: {
  email: string;
  role: Role;
  permissions?: string[];
  actorId: string | number;
  actorEmail: string;
  clientIp?: string;
}): Promise<{ ok: true; invitation: TeamInvitation; rawToken: string } | { ok: false; error: string }> {
  const email = opts.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  // Check if member already exists
  const existingMember = (await db()
    .prepare('SELECT id, status FROM team_members WHERE email = ?')
    .get(email)) as { id: number; status: string } | undefined;
  if (existingMember) {
    return { ok: false, error: 'A team member with this email already exists.' };
  }

  // Revoke any existing active invitations for this email
  await db()
    .prepare("UPDATE team_invitations SET status = 'revoked', updated_at = datetime('now') WHERE email = ? AND status = 'pending'")
    .run(email);

  const { raw, hash } = generateInvitationToken();
  const perms = JSON.stringify(opts.permissions || []);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  const actorNumId = typeof opts.actorId === 'number' ? opts.actorId : null;

  const res = await db()
    .prepare(`INSERT INTO team_invitations (email, role, permissions, token_hash, status, invited_by, expires_at)
      VALUES (?, ?, ?, ?, 'pending', ?, ?)`)
    .run(email, opts.role, perms, hash, actorNumId, expiresAt);

  await logTeamAction({
    actorId: opts.actorId,
    actorEmail: opts.actorEmail,
    action: 'invite_sent',
    targetEmail: email,
    details: { role: opts.role, permissions: opts.permissions, invitationId: res.lastInsertRowid },
    ipAddress: opts.clientIp,
  });

  await sendInvitationEmail(email, opts.role, raw);

  const invitation: TeamInvitation = {
    id: res.lastInsertRowid,
    email,
    role: opts.role,
    permissions: opts.permissions || [],
    status: 'pending',
    invited_by: actorNumId,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return { ok: true, invitation, rawToken: raw };
}

export async function resendInvitation(
  invitationId: number,
  opts: { actorId: string | number; actorEmail: string; clientIp?: string }
): Promise<{ ok: true; rawToken: string } | { ok: false; error: string }> {
  const inv = (await db()
    .prepare('SELECT * FROM team_invitations WHERE id = ?')
    .get(invitationId)) as (Omit<TeamInvitation, 'permissions'> & { permissions: string }) | undefined;

  if (!inv) return { ok: false, error: 'Invitation not found.' };
  if (inv.status === 'accepted') return { ok: false, error: 'This invitation has already been accepted.' };

  const { raw, hash } = generateInvitationToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);

  await db()
    .prepare(`UPDATE team_invitations SET token_hash = ?, status = 'pending', expires_at = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(hash, expiresAt, invitationId);

  await logTeamAction({
    actorId: opts.actorId,
    actorEmail: opts.actorEmail,
    action: 'invite_resent',
    targetEmail: inv.email,
    details: { invitationId },
    ipAddress: opts.clientIp,
  });

  await sendInvitationEmail(inv.email, inv.role, raw);
  return { ok: true, rawToken: raw };
}

export async function revokeInvitation(
  invitationId: number,
  opts: { actorId: string | number; actorEmail: string; clientIp?: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const inv = (await db()
    .prepare('SELECT email, status FROM team_invitations WHERE id = ?')
    .get(invitationId)) as { email: string; status: string } | undefined;

  if (!inv) return { ok: false, error: 'Invitation not found.' };
  if (inv.status === 'accepted') return { ok: false, error: 'Cannot revoke an accepted invitation.' };

  await db()
    .prepare("UPDATE team_invitations SET status = 'revoked', updated_at = datetime('now') WHERE id = ?")
    .run(invitationId);

  await logTeamAction({
    actorId: opts.actorId,
    actorEmail: opts.actorEmail,
    action: 'invite_revoked',
    targetEmail: inv.email,
    details: { invitationId },
    ipAddress: opts.clientIp,
  });

  return { ok: true };
}

export async function getInvitationByToken(rawToken: string): Promise<TeamInvitation | null> {
  const hash = hashToken(rawToken);
  const inv = (await db()
    .prepare('SELECT * FROM team_invitations WHERE token_hash = ?')
    .get(hash)) as (Omit<TeamInvitation, 'permissions'> & { permissions: string }) | undefined;

  if (!inv) return null;

  // Check if expired
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  if (inv.status === 'pending' && inv.expires_at < now) {
    await db()
      .prepare("UPDATE team_invitations SET status = 'expired', updated_at = datetime('now') WHERE id = ?")
      .run(inv.id);
    inv.status = 'expired';
  }

  return {
    ...inv,
    permissions: JSON.parse(inv.permissions || '[]'),
  };
}

export async function acceptInvitation(
  rawToken: string,
  opts: { name: string; password: string; clientIp?: string }
): Promise<{ ok: true; member: TeamMember } | { ok: false; error: string }> {
  const name = opts.name?.trim();
  const password = opts.password?.trim();
  if (!name || name.length < 2) return { ok: false, error: 'Please enter your full name.' };
  if (!password || password.length < 8) return { ok: false, error: 'Password must be at least 8 characters long.' };

  const hash = hashToken(rawToken);

  return tx(async (d) => {
    const inv = (await d
      .prepare('SELECT * FROM team_invitations WHERE token_hash = ?')
      .get(hash)) as (Omit<TeamInvitation, 'permissions'> & { permissions: string }) | undefined;

    if (!inv) return { ok: false, error: 'Invalid or unknown invitation link.' };
    if (inv.status === 'revoked') return { ok: false, error: 'This invitation has been revoked by an administrator.' };
    if (inv.status === 'accepted') return { ok: false, error: 'This invitation has already been accepted.' };

    const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
    if (inv.expires_at < now) {
      await d.prepare("UPDATE team_invitations SET status = 'expired', updated_at = datetime('now') WHERE id = ?").run(inv.id);
      return { ok: false, error: 'This invitation has expired. Please ask an admin to resend it.' };
    }

    // Check if account already exists
    const existing = await d.prepare('SELECT id FROM team_members WHERE email = ?').get(inv.email);
    if (existing) {
      await d.prepare("UPDATE team_invitations SET status = 'accepted', updated_at = datetime('now') WHERE id = ?").run(inv.id);
      return { ok: false, error: 'An account with this email already exists. Please sign in.' };
    }

    const pwHash = hashPassword(password);
    const ins = await d.prepare(`INSERT INTO team_members (name, email, password_hash, role, permissions, status, invited_by)
      VALUES (?, ?, ?, ?, ?, 'active', ?)`).run(name, inv.email, pwHash, inv.role, inv.permissions, inv.invited_by);

    await d.prepare("UPDATE team_invitations SET status = 'accepted', updated_at = datetime('now') WHERE id = ?").run(inv.id);

    await logTeamAction(
      {
        actorId: ins.lastInsertRowid,
        actorEmail: inv.email,
        action: 'invite_accepted',
        targetEmail: inv.email,
        details: { memberId: ins.lastInsertRowid, role: inv.role },
        ipAddress: opts.clientIp,
      },
      d
    );

    const member: TeamMember = {
      id: ins.lastInsertRowid,
      name,
      email: inv.email,
      role: inv.role,
      permissions: JSON.parse(inv.permissions || '[]'),
      status: 'active',
      invited_by: inv.invited_by,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_active_at: null,
    };

    return { ok: true, member };
  });
}

/* ---------------- Member Management ---------------- */

export async function listTeamMembers(): Promise<TeamMember[]> {
  const rows = (await db()
    .prepare('SELECT id, name, email, role, permissions, status, invited_by, created_at, updated_at, last_active_at FROM team_members ORDER BY id ASC')
    .all()) as (Omit<TeamMember, 'permissions'> & { permissions: string })[];

  return rows.map((r) => ({
    ...r,
    permissions: JSON.parse(r.permissions || '[]'),
  }));
}

export async function getTeamMemberById(id: number): Promise<TeamMember | null> {
  const r = (await db()
    .prepare('SELECT id, name, email, role, permissions, status, invited_by, created_at, updated_at, last_active_at FROM team_members WHERE id = ?')
    .get(id)) as (Omit<TeamMember, 'permissions'> & { permissions: string }) | undefined;

  if (!r) return null;
  return {
    ...r,
    permissions: JSON.parse(r.permissions || '[]'),
  };
}

export async function updateMemberRole(
  memberId: number,
  opts: {
    role: Role;
    permissions?: string[];
    actorId: string | number;
    actorEmail: string;
    clientIp?: string;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const member = await getTeamMemberById(memberId);
  if (!member) return { ok: false, error: 'Member not found.' };

  // Safety check: Cannot demote the last owner
  if (member.role === 'owner' && opts.role !== 'owner') {
    const ownerCount = ((await db().prepare("SELECT COUNT(*) n FROM team_members WHERE role = 'owner' AND status = 'active'").get()) as { n: number }).n;
    if (ownerCount <= 1) {
      return { ok: false, error: 'Cannot demote the only active owner in the store.' };
    }
  }

  const perms = JSON.stringify(opts.permissions || []);
  await db()
    .prepare("UPDATE team_members SET role = ?, permissions = ?, updated_at = datetime('now') WHERE id = ?")
    .run(opts.role, perms, memberId);

  await logTeamAction({
    actorId: opts.actorId,
    actorEmail: opts.actorEmail,
    action: 'role_changed',
    targetEmail: member.email,
    details: { memberId, oldRole: member.role, newRole: opts.role, permissions: opts.permissions },
    ipAddress: opts.clientIp,
  });

  return { ok: true };
}

export async function setMemberStatus(
  memberId: number,
  status: 'active' | 'suspended',
  opts: { actorId: string | number; actorEmail: string; clientIp?: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const member = await getTeamMemberById(memberId);
  if (!member) return { ok: false, error: 'Member not found.' };

  // Safety check: Cannot suspend owner
  if (member.role === 'owner' && status === 'suspended') {
    return { ok: false, error: 'Store owners cannot be suspended.' };
  }

  await db()
    .prepare("UPDATE team_members SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, memberId);

  await logTeamAction({
    actorId: opts.actorId,
    actorEmail: opts.actorEmail,
    action: status === 'suspended' ? 'member_suspended' : 'member_reactivated',
    targetEmail: member.email,
    details: { memberId, status },
    ipAddress: opts.clientIp,
  });

  return { ok: true };
}

export async function deleteMember(
  memberId: number,
  opts: { actorId: string | number; actorEmail: string; clientIp?: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const member = await getTeamMemberById(memberId);
  if (!member) return { ok: false, error: 'Member not found.' };

  // Safety check: Cannot delete an owner
  if (member.role === 'owner') {
    return { ok: false, error: 'Store owners cannot be removed.' };
  }

  await db().prepare('DELETE FROM team_members WHERE id = ?').run(memberId);

  await logTeamAction({
    actorId: opts.actorId,
    actorEmail: opts.actorEmail,
    action: 'member_deleted',
    targetEmail: member.email,
    details: { memberId, name: member.name, role: member.role },
    ipAddress: opts.clientIp,
  });

  return { ok: true };
}

export async function authenticateTeamMember(
  email: string,
  password: string
): Promise<{ ok: true; member: TeamMember } | { ok: false; error: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const r = (await db()
    .prepare('SELECT * FROM team_members WHERE email = ?')
    .get(cleanEmail)) as (TeamMember & { password_hash: string }) | undefined;

  if (!r) return { ok: false, error: 'Invalid email or password.' };
  if (r.status === 'suspended') return { ok: false, error: 'This account has been suspended. Please contact your store administrator.' };

  const valid = verifyPassword(password, r.password_hash);
  if (!valid) return { ok: false, error: 'Invalid email or password.' };

  // Update last active
  await db().prepare("UPDATE team_members SET last_active_at = datetime('now') WHERE id = ?").run(r.id);

  return {
    ok: true,
    member: {
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      permissions: JSON.parse((r.permissions as unknown as string) || '[]'),
      status: r.status,
      invited_by: r.invited_by,
      created_at: r.created_at,
      updated_at: r.updated_at,
      last_active_at: new Date().toISOString(),
    },
  };
}
