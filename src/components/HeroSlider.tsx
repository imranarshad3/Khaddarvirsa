'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';

// Where admin uploads land: data/uploads in development, the linked Vercel Blob store in production.
// Only these go through the image optimiser, because only these hosts are allowed in next.config.
const UPLOADED = /^\/|^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i;

/** Full-width hero: admin slides on a scroll-snap track, so a swipe on a phone and the arrows do the same thing. */
export default function HeroSlider({ slides }: { slides: { img: string; link: string }[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const n = slides.length;

  const go = useCallback((k: number) => {
    const el = track.current;
    if (!el) return;
    // Urdu lays the page out right-to-left, where scrollLeft runs negative.
    const rtl = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    el.scrollTo({ left: rtl * el.clientWidth * (((k % n) + n) % n), behavior: 'smooth' });
  }, [n]);

  useEffect(() => {
    if (n < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => go(i + 1), 6000);
    return () => clearTimeout(t);
  }, [i, n, paused, go]);

  return (
    <section aria-roledescription="carousel" aria-label="Featured" className="relative overflow-hidden bg-ink"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div ref={track} onScroll={(e) => setI(Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {slides.map((s, k) => {
          // Slides are uploaded at whatever shape the photo came in, so the box keeps a steady ratio and
          // object-top crops the floor rather than the face. Uploads go through the image optimiser (one
          // slide was a 2 MB PNG); a pasted off-site URL is not allowed through it, so that stays a plain img.
          // Every slide loads at once: a lazy one is still off to the side when the slider moves to it, and
          // would arrive blank.
          const img = UPLOADED.test(s.img)
            ? <Image src={s.img} alt={`Slide ${k + 1}`} fill sizes="100vw" priority={k === 0} loading={k === 0 ? undefined : 'eager'} className="object-cover object-top" />
            : <img src={s.img} alt={`Slide ${k + 1}`} className="absolute inset-0 h-full w-full object-cover object-top" />;
          return (
            <div key={k} aria-roledescription="slide" aria-label={`${k + 1} of ${n}`} aria-hidden={k !== i}
              className="relative aspect-[4/3] max-h-[70vh] w-full shrink-0 snap-center sm:aspect-[16/9]">
              {s.link ? <a href={s.link} tabIndex={k === i ? 0 : -1} className="absolute inset-0">{img}</a> : img}
            </div>
          );
        })}
      </div>
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink/85 via-ink/30 to-transparent" />

      {n > 1 && (
        <div className="container-kk absolute inset-x-0 bottom-5 z-[2] flex items-center gap-4 text-white md:bottom-6 md:gap-5">
          <span className="font-display text-[18px] text-sand">{String(i + 1).padStart(2, '0')}</span>
          <div className="flex flex-1 gap-2 md:max-w-[320px]">
            {slides.map((_, k) => (
              <button key={k} type="button" aria-label={`Go to slide ${k + 1}`} aria-current={k === i} onClick={() => go(k)}
                className="relative h-[2px] flex-1 overflow-hidden bg-white/25">
                <span key={k === i ? `${i}-on` : k} className={`absolute inset-y-0 left-0 bg-sand ${k < i ? 'w-full' : k === i ? (paused ? 'w-full' : 'w-full animate-[kk-progress_6s_linear]') : 'w-0'}`} />
              </button>
            ))}
          </div>
          <span className="font-display text-[18px] text-white/40">{String(n).padStart(2, '0')}</span>
          <div className="ml-auto flex gap-2">
            <button type="button" aria-label="Previous slide" onClick={() => go(i - 1)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-ink/35 text-[18px] backdrop-blur-sm transition-colors hover:bg-white hover:text-ink">←</button>
            <button type="button" aria-label="Next slide" onClick={() => go(i + 1)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-ink/35 text-[18px] backdrop-blur-sm transition-colors hover:bg-white hover:text-ink">→</button>
          </div>
        </div>
      )}
    </section>
  );
}
