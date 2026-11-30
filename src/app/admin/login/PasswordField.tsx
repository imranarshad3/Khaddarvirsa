'use client';
import { useId, useState, type ReactNode } from 'react';
import { EyeIcon, EyeOffIcon } from '@/components/icons';
import { loginInput, loginLabel } from './styles';

/** Password input with a show/hide toggle. Shared by sign-in, invitation sign-up and password reset. */
export default function PasswordField({
  name = 'password',
  label = 'Password',
  autoComplete = 'current-password',
  minLength,
  placeholder,
  autoFocus,
  aside,
}: {
  name?: string;
  label?: string;
  autoComplete?: string;
  minLength?: number;
  placeholder?: string;
  autoFocus?: boolean;
  aside?: ReactNode;
}) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={loginLabel}>{label}</label>
        {aside}
      </div>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={show ? 'text' : 'password'}
          required
          minLength={minLength}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          className={`${loginInput} pr-12`}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:text-ink focus-visible:text-ink"
        >
          {show ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}
