import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { clientIp } from '@/lib/rateLimit';
import {
  adminConfigured,
  checkPassword,
  clearLoginThrottle,
  isAdmin,
  loginThrottled,
  passwordConfigured,
  recordLoginFailure,
  startSession,
} from '@/lib/auth';
import { teamMemberLogin } from '@/app/admin/actions';
import AuthShell from './AuthShell';
import PasswordField from './PasswordField';
import { loginButton, loginInput, loginLabel } from './styles';

export const metadata: Metadata = { title: 'Admin login', robots: { index: false } };

/** Break-glass sign-in with ADMIN_PASSWORD, for when nobody can get in with their own account. */
async function masterLogin(form: FormData) {
  'use server';
  const ip = await clientIp();
  if (await loginThrottled(ip)) redirect('/admin/login?e=locked');
  if (!checkPassword(String(form.get('password') ?? ''))) {
    await recordLoginFailure(ip);
    redirect('/admin/login?e=1');
  }
  await clearLoginThrottle(ip);
  await startSession();
  redirect('/admin');
}

const alert = 'rounded-xl border border-sale/20 bg-red-50 p-3 text-[14px] text-sale';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; out?: string; error?: string; email?: string }>;
}) {
  if (await isAdmin()) redirect('/admin');
  const { e, out, error, email } = await searchParams;

  return (
    <AuthShell
      kicker="Store Studio"
      headline="Orders, products, team and catalog, all in one place."
      title="Welcome back"
      subtitle="Sign in to manage your store."
    >
      {error && <p role="alert" className={`mb-4 ${alert}`}>{error}</p>}
      {out === '1' && !error && (
        <p className="mb-4 rounded-xl border border-line bg-white p-3 text-center text-[14px] text-ink-2">You are signed out.</p>
      )}

      <form action={teamMemberLogin} className="space-y-4 text-left">
        <div>
          <label htmlFor="team-email" className={loginLabel}>Email address</label>
          <input
            id="team-email"
            name="email"
            type="email"
            required
            autoFocus={!email}
            defaultValue={email ?? ''}
            autoComplete="email"
            placeholder="name@example.com"
            className={loginInput}
          />
        </div>
        <PasswordField
          label="Password"
          autoFocus={Boolean(email)}
          aside={
            <Link href="/admin/forgot-password" className="text-[12px] font-semibold text-gold-dark hover:text-ink">
              Forgot password?
            </Link>
          }
        />
        <button type="submit" className={loginButton}>Sign in</button>
      </form>

      {passwordConfigured() && (
        <details open={Boolean(e)} className="mt-8 border-t border-line pt-4">
          <summary className="cursor-pointer list-none text-center text-[12px] text-muted hover:text-ink">
            Can&apos;t sign in? Use the store master password
          </summary>
          <form action={masterLogin} className="mt-4 space-y-4 text-left">
            {e && (
              <p role="alert" className={alert}>
                {e === 'locked' ? 'Too many attempts. Try again in 15 minutes.' : 'Wrong master password.'}
              </p>
            )}
            <p className="text-[13px] leading-relaxed text-muted">
              The master password signs you in as the store owner. Use it only if your own account is locked out.
            </p>
            <PasswordField label="Store master password" autoFocus={Boolean(e)} />
            <button className={loginButton}>Sign in as owner</button>
          </form>
        </details>
      )}

      {!adminConfigured() && (
        <p className="mt-4 rounded-xl bg-yellow-50 p-3 text-[13px] text-ink-2">
          The admin panel is disabled. Set <code>SESSION_SECRET</code> (32+ characters) in the server environment.
        </p>
      )}
    </AuthShell>
  );
}
