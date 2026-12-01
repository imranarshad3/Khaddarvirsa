'use client';
import { useEffect, useState } from 'react';

/**
 * The bulletin above the header ("FLAT 50% OFF"). A phone has room for one message at a time, so several
 * messages take turns there; from sm up they all fit on one line with a gold diamond between them.
 */
export default function AnnouncementBar({ texts }: { texts: string[] }) {
  const [i, setI] = useState(0);
  const n = texts.length;
  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 4500);
    return () => clearInterval(t);
  }, [n]);
  if (!n) return null;
  // Folds away once the visitor scrolls, leaving a slimmer sticky header.
  return (
    <div className="grid grid-rows-[1fr] bg-ink transition-[grid-template-rows] duration-300 group-data-[scrolled]/hdr:grid-rows-[0fr]">
      <div className="overflow-hidden">
        <p aria-live="polite" className="flex items-center justify-center px-3 py-2 text-center text-[11px] font-medium uppercase tracking-[0.28em] text-sand">
          {texts.map((t, k) => (
            <span key={k} className={`items-center sm:inline-flex ${k === i % n ? 'inline-flex' : 'hidden'}`}>
              {k > 0 && <span aria-hidden className="mx-5 hidden h-1 w-1 rotate-45 bg-gold sm:inline-block" />}{t}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
