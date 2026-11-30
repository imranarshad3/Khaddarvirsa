import type { Metadata } from 'next';
import Link from 'next/link';
import { verifyPasswordResetToken } from '@/lib/team';
import { resetPasswordAction } from '@/app/admin/actions';
import AuthShell from '@/app/admin/login/AuthShell';
import PasswordField from '@/app/admin/login/PasswordField';
import { loginButton } from '@/app/admin/login/styles';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false } };

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error } = await searchParams;
  const member = await verifyPasswordResetToken(token);

  if (!member) {
    return (
      <AuthShell
        kicker="Store Studio"
        headline="Links expire, on purpose."
        title="This link no longer works"
        subtitle="Reset links last an hour and can be used once."
        footer={
          <Link href="/admin/login" className="hover:text-ink">
            ← Back to sign in
          </Link>
        }
      >
        <Link href="/admin/forgot-password" className={loginButton}>
          Send me a new link
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      kicker="Store Studio"
      headline="Choose a password you will remember."
      title="New password"
      subtitle={`For ${member.email}`}
      footer={
        <Link href="/admin/login" className="hover:text-ink">
          ← Back to sign in
        </Link>
      }
    >
      <form action={resetPasswordAction} className="space-y-4 text-left">
        <input type="hidden" name="token" value={token} />
        {error && (
          <p role="alert" className="rounded-xl border border-sale/20 bg-red-50 p-3 text-[14px] text-sale">
            {error}
          </p>
        )}
        <PasswordField
          label="New password"
          autoComplete="new-password"
          minLength={8}
          placeholder="At least 8 characters"
          autoFocus
        />
        <PasswordField
          name="confirm_password"
          label="Confirm new password"
          autoComplete="new-password"
          minLength={8}
          placeholder="Repeat the password"
        />
        <button type="submit" className={loginButton}>
          Save password and sign in
        </button>
      </form>
    </AuthShell>
  );
}
