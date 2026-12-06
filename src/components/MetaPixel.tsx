'use client';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/** Meta Pixel "Khaddar Virsa Web". Public by design — it ships in the page source either way. */
export const PIXEL_ID = '2206079690114636';

declare global {
  interface Window { fbq?: (...args: unknown[]) => void }
}

/**
 * Send one Meta Pixel event. Does nothing when the pixel is off (dev, preview, ad blocker).
 * `eventId` lets the Conversions API send the same event later without it being counted twice.
 */
export const track = (event: string, data?: Record<string, unknown>, eventId?: string) =>
  window.fbq?.('track', event, data, eventId ? { eventID: eventId } : undefined);

export const CURRENCY = 'PKR';

/** A product's id for Meta. The catalog feed must use the same ids or events match no product. */
export const contentId = (id: number) => String(id);

/** Fires one event when it mounts, for server components that cannot call track() themselves. */
export function PixelEvent({ event, data, eventId }: { event: string; data?: Record<string, unknown>; eventId?: string }) {
  const fired = useRef(false);
  // No dependency array: the guard fires it exactly once, and re-renders cannot double-count.
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    track(event, data, eventId);
  });
  return null;
}

/**
 * Base pixel plus a PageView on every route change — Next.js navigates on the client, so without
 * this the pixel would only ever count the first page a visitor lands on.
 */
export default function MetaPixel() {
  const path = usePathname();
  const mounted = useRef(false);

  useEffect(() => {
    // The inline snippet below already sends the landing PageView; skip it once so it is not doubled.
    if (!mounted.current) { mounted.current = true; return; }
    track('PageView');
  }, [path]);

  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">{`
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${PIXEL_ID}');fbq('track','PageView');`}</Script>
      <noscript>
        <img height="1" width="1" style={{ display: 'none' }} alt=""
          src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`} />
      </noscript>
    </>
  );
}
