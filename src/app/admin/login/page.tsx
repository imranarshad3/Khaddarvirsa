import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { clientIp } from '@/lib/rateLimit';
import {
  adminConfigured,
  checkPassword,
  clearLoginThrottle,
  clerkConfigured,
  clerkUserIsAdmin,
  isAdmin,
  loginThrottled,
  passwordConfigured,
  recordLoginFailure,
  startSession,
} from '@/lib/auth';
import { teamMemberLogin } from '@/app/admin/actions';
import AuthShell from './AuthShell';
import ClerkAdminSignIn from './ClerkAdminSignIn';
import PasswordField from './PasswordField';
import { loginButton, loginInput, loginLabel } from './styles';

export const metadata: Metadata = { title: 'Admin login', robots: { index: false } };

async function login(form: FormData) {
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

async function clerkLogin(token: string): Promise<{ ok: true } | { ok: false; error: string }> {
  'use server';
  const ip = await clientIp();
  if (await loginThrottled(ip)) return { ok: false, error: 'Too many attempts. Try again in 15 minutes.' };
  const r = await clerkUserIsAdmin(String(token ?? ''));
  if (r === 'ok') {
    await clearLoginThrottle(ip);
    await startSession();
    return { ok: true };
  }
  if (r === 'unavailable') return { ok: false, error: 'Could not check admin access right now. Please try again.' };
  await recordLoginFailure(ip);
  return {
    ok: false,
    error: r === 'denied' ? 'This account is not a store administrator.' : 'Your sign-in could not be verified. Please sign in again.',
  };
}

const alert = 'rounded-xl border border-sale/20 bg-red-50 p-3 text-[14px] text-sale';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ e?: string; out?: string; error?: string; email?: string }>;
}) {
  if (await isAdmin()) redirect('/admin');
  const { e, out, error, email } = await searchParams;
  const useClerk = clerkConfigured();

  return (
    <AuthShell
      kicker="Store Studio"
      headline="Orders, products, team and catalog, all in one place."
      title="Welcome back"
      subtitle="Sign in to manage your store."
    >
      {error && (
        <p role="alert" className={`mb-4 ${alert}`}>
          {error}
        </p>
      )}
      {out === '1' && !error && (
        <p className="mb-4 rounded-xl border border-line bg-white p-3 text-center text-[14px] text-ink-2">You are signed out.</p>
      )}

      <form action={teamMemberLogin} className="space-y-4 text-left">
        <div>
          <label htmlFor="team-email" className={loginLabel}>
            Email address
          </label>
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
        <button type="submit" className={loginButton}>
          Sign in
        </button>
      </form>

      {/* Alternative: Store Master Password / Clerk */}
      {(passwordConfigured() || useClerk) && (
        <details open={Boolean(e)} className="mt-6 border-t border-line pt-4">
          <summary className="cursor-pointer list-none text-center text-[13px] font-medium text-gold-dark hover:text-ink">
            Other ways to sign in
          </summary>
          <div className="mt-4 space-y-4 text-left">
            {useClerk && (
              <ClerkAdminSignIn
                publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY!}
                signIn={clerkLogin}
                signedOut={out === '1'}
              />
            )}
            {passwordConfigured() && (
              <form action={login} className="space-y-4">
                {e && (
                  <p role="alert" className={alert}>
                    {e === 'locked' ? 'Too many attempts. Try again in 15 minutes.' : 'Wrong password.'}
                  </p>
                )}
                <PasswordField label="Store master password" autoFocus={Boolean(e)} />
                <button className={loginButton}>Sign in with master password</button>
              </form>
            )}
          </div>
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
