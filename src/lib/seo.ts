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

export type FaqItem = { q: string; a: string };

/** FAQPage JSON-LD — only ever fed questions and answers visible on the page. */
export function faqJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: items.map((x) => ({
      '@type': 'Question', name: x.q,
      acceptedAnswer: { '@type': 'Answer', text: x.a },
    })),
  };
}

/** ItemList JSON-LD for listing pages (collection / categories). */
export function itemListJsonLd(base: string, name: string, items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org', '@type': 'ItemList', name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 100).map((p, i) => ({
      '@type': 'ListItem', position: i + 1, name: p.name, url: base + p.path,
    })),
  };
}

/**
 * Parse Q&A pairs out of an Admin page body ("# Question?" heading followed
 * by the answer paragraph). Returns [] unless at least two pairs parse, so
 * FAQPage schema is never emitted for content that is not really Q&A.
 */
export function parseFaqBody(body: string): FaqItem[] {
  const blocks = body.trim().split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  const items: FaqItem[] = [];
  for (let i = 0; i < blocks.length - 1; i++) {
    const head = blocks[i];
    if (head.startsWith('# ') && head.endsWith('?')) {
      const answer = blocks[i + 1].replace(/^#\s+/, '').replace(/\s+/g, ' ').trim();
      if (answer && !blocks[i + 1].startsWith('# ')) items.push({ q: head.slice(2).trim(), a: answer });
    }
  }
  return items.length >= 2 ? items : [];
}

/** Shorten meta text to `max` characters without cutting a word in half. */
export function truncateMeta(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—-]+$/, '').trim();
}
