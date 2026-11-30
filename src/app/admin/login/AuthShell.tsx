import Link from 'next/link';
import type { ReactNode } from 'react';

/** The shared split layout behind every admin auth screen: brand panel on the left, one card on the right. */
export default function AuthShell({
  kicker,
  headline,
  title,
  subtitle,
  children,
  footer,
}: {
  kicker: string;
  headline: string;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main lang="en" dir="ltr" className="grid min-h-screen bg-paper lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <img src="/hero/product-craft-courtyard.webp" alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-12 text-sand">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-gold">{kicker}</p>
          <p className="mt-3 max-w-md font-display text-[40px] leading-tight text-white">{headline}</p>
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-[400px]">
          <img
            src="/brand/khaddar-virsa-logo-hq.png"
            alt="Khaddar Virsa"
            width={1188}
            height={864}
            className="mx-auto mb-6 h-20 w-auto"
          />
          <h1 className="text-center font-display text-[32px] leading-tight text-ink">{title}</h1>
          {subtitle && <p className="mb-6 mt-1 text-center text-[15px] text-muted">{subtitle}</p>}
          {children}
          <p className="mt-10 text-center text-[12px] text-muted">
            {footer ?? (
              <Link href="/" className="hover:text-ink">
                ← Back to the shop
              </Link>
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
