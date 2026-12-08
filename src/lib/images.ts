// Client-safe image helpers (no server-only imports here — client components
// like the hero and the gallery use these too).

// Hosts next/image may optimise (see images.remotePatterns in next.config.ts).
// Admin can paste any off-site URL into a product or hero photo; those must stay
// a plain <img> — the optimiser would return a 400 and the photo would break.
const OPTIMIZABLE = /^\/|^https:\/\/(?:[a-z0-9-]+\.public\.blob\.vercel-storage\.com|kamaliakhaddar\.pk)\//i;
export function optimizableImage(src: string | null | undefined): boolean {
  return !!src && OPTIMIZABLE.test(src);
}
