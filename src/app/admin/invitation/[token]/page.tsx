import type { Metadata } from 'next';
import Link from 'next/link';
import { getInvitationByToken } from '@/lib/team';
import { ROLE_LABELS, type Role } from '@/lib/rbac';
import { acceptInvitationAction } from '@/app/admin/actions';
import { loginButton, loginInput, loginLabel } from '@/app/admin/login/styles';

export const metadata: Metadata = {
  title: 'Accept Team Invitation | Khaddar Virsa',
  robots: { index: false },
};

export default async function InvitationPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error } = await searchParams;

  const invitation = await getInvitationByToken(token);

  if (!invitation || invitation.status !== 'pending') {
    const message = !invitation
      ? 'This invitation link is invalid or has expired.'
      : invitation.status === 'revoked'
      ? 'This invitation has been revoked by an administrator.'
      : invitation.status === 'accepted'
      ? 'This invitation has already been accepted.'
      : 'This invitation has expired.';

    return (
      <main lang="en" dir="ltr" className="flex min-h-screen items-center justify-center bg-paper p-6">
        <div className="w-full max-w-[420px] rounded-3xl border border-line bg-white p-8 text-center shadow-lg">
          <img
            src="/brand/khaddar-virsa-logo-hq.png"
            alt="Khaddar Virsa"
            width={1188}
            height={864}
            className="mx-auto mb-6 h-16 w-auto"
          />
          <h1 className="font-display text-[26px] text-ink">Invitation Unavailable</h1>
          <p className="mt-2 text-[14px] text-muted">{message}</p>
          <div className="mt-6">
            <Link
              href="/admin/login"
              className="inline-flex rounded-full bg-ink px-6 py-2.5 text-[13px] font-semibold uppercase tracking-wider text-sand hover:bg-gold-dark"
            >
              Go to Sign In
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const roleLabel = ROLE_LABELS[invitation.role as Role] || invitation.role;

  return (
    <main lang="en" dir="ltr" className="grid min-h-screen bg-paper lg:grid-cols-[1.1fr_1fr]">
      {/* Visual Side Banner */}
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <img
          src="/hero/product-craft-courtyard.webp"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-sand">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-gold">
            Team Invitation
          </p>
          <p className="mt-3 max-w-md font-display text-[40px] leading-tight text-white">
            Welcome to Khaddar Virsa Studio.
          </p>
        </div>
      </div>

      {/* Acceptance Form */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-[420px]">
          <img
            src="/brand/khaddar-virsa-logo-hq.png"
            alt="Khaddar Virsa"
            width={1188}
            height={864}
            className="mx-auto mb-6 h-20 w-auto"
          />
          <h1 className="text-center font-display text-[30px] text-ink">Set up your account</h1>
          <p className="mb-6 mt-1 text-center text-[14px] text-muted">
            You&apos;ve been invited as a <strong className="text-ink">{roleLabel}</strong>.
          </p>

          {error && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-sale/20 bg-red-50 p-3 text-[14px] text-sale"
            >
              {error}
            </p>
          )}

          <form action={acceptInvitationAction} className="space-y-4 text-left">
            <input type="hidden" name="token" value={token} />

            <div>
              <label className={loginLabel}>Email Address</label>
              <input
                type="email"
                readOnly
                value={invitation.email}
                className={`${loginInput} bg-soft text-muted cursor-not-allowed`}
              />
            </div>

            <div>
              <label htmlFor="name" className={loginLabel}>
                Full Name *
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                autoFocus
                placeholder="e.g. Imran Khan"
                className={loginInput}
              />
            </div>

            <div>
              <label htmlFor="password" className={loginLabel}>
                Create Password *
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                className={loginInput}
              />
            </div>

            <div>
              <label htmlFor="confirm_password" className={loginLabel}>
                Confirm Password *
              </label>
              <input
                id="confirm_password"
                name="confirm_password"
                type="password"
                required
                minLength={8}
                placeholder="Repeat password"
                className={loginInput}
              />
            </div>

            <button type="submit" className={loginButton}>
              Accept Invitation &amp; Enter Studio
            </button>
          </form>

          <p className="mt-8 text-center text-[12px] text-muted">
            Already have an account?{' '}
            <Link href="/admin/login" className="underline hover:text-ink">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
