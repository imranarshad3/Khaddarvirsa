/**
 * Shared SEO fallback copy and helpers.
 *
 * Pure module — no DB, no env — so the same strings are used by the settings
 * defaults, the first-run seed and the layout fallbacks, and they stay in sync.
 *
 * The live site's homepage title/description live in the DB (Admin → Settings →
 * Search engines), so changing these constants alone does NOT change the live
 * site. They are the fallback when the DB value is empty, and the values the
 * admin should copy into the live settings (see docs/seo.md).
 */

// Admin → Settings caps the site title at 70 characters and the description at 170.
export const DEFAULT_SEO_TITLE = "Khaddar Virsa · Premium Men's Khaddar Suits | Kamalia";
export const DEFAULT_SEO_DESCRIPTION =
  'Premium Kamalia khaddar suits for men — unstitched winter khaddar & cotton khaddi, 7 metres, 100% cotton. Cash on Delivery across Pakistan.';

/** Shorten meta text to `max` characters without cutting a word in half. */
export function truncateMeta(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—-]+$/, '').trim();
}
