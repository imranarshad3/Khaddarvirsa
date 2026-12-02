import Link from 'next/link';
import { textOn } from '@/lib/color';
import Countdown from './Countdown';

/**
 * The deal strip above the header: the sale headline and a live countdown, in the admin's sale colour.
 * Folds away on scroll like the bulletin, so the sticky header stays slim.
 */
export default function DealBar({ text, endsAt, color }: { text: string; endsAt: string; color: string }) {
  return (
    <div className="grid grid-rows-[1fr] transition-[grid-template-rows] duration-300 group-data-[scrolled]/hdr:grid-rows-[0fr]" style={{ background: color, color: textOn(color) }}>
      <div className="overflow-hidden">
        <Link href="/today-sale" className="container-kk flex flex-col items-center justify-center gap-2 py-2.5 text-center sm:flex-row sm:gap-7">
          {/* dir=auto: an Urdu headline on an English page otherwise reorders, splitting a discount code in two. */}
          <p dir="auto" className="font-display text-[18px] font-semibold leading-tight sm:text-[22px]">{text}</p>
          <Countdown to={endsAt} box="border-black/5 bg-white/90 text-ink shadow-sm" />
        </Link>
      </div>
    </div>
  );
}
