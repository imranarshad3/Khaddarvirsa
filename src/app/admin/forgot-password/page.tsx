import type { Metadata } from 'next';
import Link from 'next/link';
import { requestPasswordReset } from '@/app/admin/actions';
import AuthShell from '@/app/admin/login/AuthShell';
import { loginButton, loginInput, loginLabel } from '@/app/admin/login/styles';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false } };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string; email?: string }>;
}) {
  const { sent, error, email } = await searchParams;

  return (
    <AuthShell
      kicker="Store Studio"
      headline="Locked out? One email puts you back in."
      title="Reset your password"
      subtitle={sent ? undefined : 'We will email you a link to choose a new password.'}
      footer={
        <Link href="/admin/login" className="hover:text-ink">
          ← Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="rounded-2xl border border-line bg-white p-6 text-center">
          <p className="text-[15px] text-ink">Check your inbox.</p>
          <p className="mt-2 text-[14px] text-muted">
            If that address belongs to a team member, a reset link is on its way. The link works once and expires in an hour.
          </p>
          <p className="mt-4 text-[13px] text-muted">
            Nothing arrived? Check your spam folder, or{' '}
            <Link href="/admin/forgot-password" className="font-semibold text-gold-dark hover:text-ink">
              try again
            </Link>
            .
          </p>
        </div>
      ) : (
        <form action={requestPasswordReset} className="space-y-4 text-left">
          {error && (
            <p role="alert" className="rounded-xl border border-sale/20 bg-red-50 p-3 text-[14px] text-sale">
              {error}
            </p>
          )}
          <div>
            <label htmlFor="email" className={loginLabel}>
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoFocus
              defaultValue={email ?? ''}
              autoComplete="email"
              placeholder="name@example.com"
              className={loginInput}
            />
          </div>
          <button type="submit" className={loginButton}>
            Email me a reset link
          </button>
        </form>
      )}
    </AuthShell>
  );
}
