import type { Metadata } from 'next';
import Link from 'next/link';
import { getInvitationByToken } from '@/lib/team';
import { ROLE_LABELS, type Role } from '@/lib/rbac';
import { acceptInvitationAction } from '@/app/admin/actions';
import AuthShell from '@/app/admin/login/AuthShell';
import PasswordField from '@/app/admin/login/PasswordField';
import { loginButton, loginInput, loginLabel } from '@/app/admin/login/styles';

export const metadata: Metadata = {
  title: 'Accept Team Invitation | Khaddar Virsa',
  robots: { index: false },
};

const signInFooter = (
  <>
    Already have an account?{' '}
    <Link href="/admin/login" className="font-semibold text-gold-dark hover:text-ink">
      Sign in
    </Link>
  </>
);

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
      <AuthShell
        kicker="Team Invitation"
        headline="Welcome to Khaddar Virsa Studio."
        title="Invitation unavailable"
        subtitle={message}
        footer={signInFooter}
      >
        <Link href="/admin/login" className={loginButton}>
          Go to sign in
        </Link>
      </AuthShell>
    );
  }

  const roleLabel = ROLE_LABELS[invitation.role as Role] || invitation.role;

  return (
    <AuthShell
      kicker="Team Invitation"
      headline="Welcome to Khaddar Virsa Studio."
      title="Set up your account"
      subtitle={
        <>
          You have been invited as a <strong className="text-ink">{roleLabel}</strong>.
        </>
      }
      footer={signInFooter}
    >
      <form action={acceptInvitationAction} className="space-y-4 text-left">
        <input type="hidden" name="token" value={token} />

        {error && (
          <p role="alert" className="rounded-xl border border-sale/20 bg-red-50 p-3 text-[14px] text-sale">
            {error}
          </p>
        )}

        <div>
          <label htmlFor="invite-email" className={loginLabel}>
            Email address
          </label>
          <input
            id="invite-email"
            type="email"
            readOnly
            value={invitation.email}
            className={`${loginInput} cursor-not-allowed bg-soft text-muted`}
          />
          <p className="mt-1.5 text-[12px] text-muted">This is the address you will sign in with.</p>
        </div>

        <div>
          <label htmlFor="name" className={loginLabel}>
            Full name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            minLength={2}
            autoFocus
            autoComplete="name"
            placeholder="e.g. Imran Khan"
            className={loginInput}
          />
        </div>

        <PasswordField
          label="Create password"
          autoComplete="new-password"
          minLength={8}
          placeholder="At least 8 characters"
        />
        <PasswordField
          name="confirm_password"
          label="Confirm password"
          autoComplete="new-password"
          minLength={8}
          placeholder="Repeat the password"
        />

        <button type="submit" className={loginButton}>
          Accept invitation &amp; enter studio
        </button>
      </form>
    </AuthShell>
  );
}
