import Script from 'next/script';

/**
 * Google Analytics 4, wired to NEXT_PUBLIC_GA_MEASUREMENT_ID.
 *
 * Renders nothing when the env var is unset or malformed, so the shop works
 * exactly as before until the ID is added — no placeholder or guessed ID is
 * ever sent to Google. The ID is a public measurement ID (it ships in the page
 * source either way), never a secret, and must NOT be committed to the repo:
 * set it in Vercel → Project → Settings → Environment Variables (Production),
 * then redeploy — NEXT_PUBLIC_* values are inlined at build time, so changing
 * the variable alone does nothing until the next deployment.
 *
 * Like MetaPixel, this is only mounted in production (see src/app/layout.tsx):
 * dev and preview visits must never land in the analytics account.
 */
export default function GoogleAnalytics() {
  const id = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '').trim();
  if (!/^G-[A-Z0-9]{4,}$/.test(id)) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">{`
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${id}');`}</Script>
    </>
  );
}
