import 'server-only';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { clearRateLimit, hit, peek } from './rateLimit';
import { db } from './db';
import { hasPermissionRule, type Permission, type Role } from './rbac';

const COOKIE = 'kk_admin';
const MAX_AGE = 60 * 60 * 12; // 12 hours

function secret() {
  const s = process.env.SESSION_SECRET;
  return s && s.length >= 32 ? s : null;
}

const passwordConfigured = () => Boolean(process.env.ADMIN_PASSWORD && secret());

/** Team members sign in with their own email and password, which only needs the session secret. */
export function adminConfigured() {
  return Boolean(secret());
}

export { passwordConfigured };

const sign = (payload: string) => crypto.createHmac('sha256', secret()!).update(payload).digest('base64url');

function safeEqual(a: string, b: string) {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkPassword(pw: string) {
  return passwordConfigured() && safeEqual(pw, process.env.ADMIN_PASSWORD!);
}

export async function startSession() {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: MAX_AGE,
  });
}

export async function startMemberSession(memberId: number) {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  const payload = `m:${memberId}:${exp}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: MAX_AGE,
  });
}
export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export type AuthUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  permissions: string[];
  status: 'active' | 'suspended';
};

export async function getCurrentUser(): Promise<AuthUser | null> {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v || !secret()) return null;

  // Case 1: Team Member session format: m:<id>:<exp>.<sig>
  if (v.startsWith('m:')) {
    const parts = v.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const [, idStr, exp] = payload.split(':');
    if (!idStr || !exp || !sig) return null;
    if (Number(exp) <= Date.now() / 1000) return null;
    if (!safeEqual(sig, sign(payload))) return null;

    const memberId = Number(idStr);
    if (!Number.isInteger(memberId)) return null;

    const row = (await db()
      .prepare('SELECT id, name, email, role, permissions, status FROM team_members WHERE id = ?')
      .get(memberId)) as { id: number; name: string; email: string; role: Role; permissions: string; status: 'active' | 'suspended' } | undefined;

    if (!row || row.status === 'suspended') return null;

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      permissions: JSON.parse(row.permissions || '[]'),
      status: row.status,
    };
  }

  // Case 2: Store Owner session format: <exp>.<sig>
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) <= Date.now() / 1000) return null;
  if (!safeEqual(sig, sign(exp))) return null;

  return {
    id: 0,
    name: 'Store Owner',
    email: 'owner@store',
    role: 'owner',
    permissions: ['*'],
    status: 'active',
  };
}

export async function isAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return user !== null && user.status === 'active';
}

export async function hasPermission(permission: Permission | string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user || user.status !== 'active') return false;
  return hasPermissionRule(user.role, user.permissions, permission);
}

/** Call at the top of admin pages and server actions requiring a specific permission. */
export async function requirePermission(permission: Permission | string): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user || user.status !== 'active') redirect('/admin/login');
  if (!hasPermissionRule(user.role, user.permissions, permission)) {
    redirect('/admin?error=' + encodeURIComponent('You do not have permission to access that area.'));
  }
  return user;
}

/** Call at the top of every admin page and every admin server action / route. */
export async function requireAdmin(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user || user.status !== 'active') redirect('/admin/login');
  return user;
}

// Shared across server instances via the rate_limits table: 5 failed sign-ins lock an IP out for 15 minutes.
export async function loginThrottled(ip: string) {
  return (await peek(`login:${ip}`)) >= 5;
}
export async function recordLoginFailure(ip: string) {
  await hit(`login:${ip}`, 15 * 60);
}
export async function clearLoginThrottle(ip: string) {
  await clearRateLimit(`login:${ip}`);
}
