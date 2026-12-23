import type { MetadataRoute } from 'next';
import { imageUrl, sitemapEntries } from '@/lib/catalog';
import { siteUrl } from '@/lib/settings';
import { db } from '@/lib/db';
import { GUIDES } from '@/lib/guides';

export const dynamic = 'force-dynamic';

// Stored as 'YYYY-MM-DD HH:MM:SS' UTC (SQLite datetime) or ISO; a bad value is left out rather than breaking the sitemap.
const when = (v: string) => { const d = new Date(v.includes('T') ? v : v.replace(' ', 'T') + 'Z'); return isNaN(+d) ? undefined : d; };

/**
 * Content pages that never reach a browser because next.config.ts redirects
 * them permanently. A sitemap must never list a URL that 308s — Google treats
 * it as a sitemap error and it was the one bad URL in the live sitemap
 * (/shipping-policy → /return-policy, verified live Dec 6, 2026). Keep this
 * list in sync with the redirects in next.config.ts; the delivery & returns
 * content lives on /return-policy, which stays listed.
 */
const REDIRECTED_PAGE_SLUGS = new Set(['shipping-policy']);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const { categories, subs, products } = (await sitemapEntries());
  const pages = ((await db().prepare("SELECT slug, updated_at FROM pages WHERE body != ''").all()) as { slug: string; updated_at: string }[])
    .filter((p) => !REDIRECTED_PAGE_SLUGS.has(p.slug));
  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/today-sale`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/collection`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/contact` },
    ...categories.map((c) => ({ url: `${base}/main-category/${c.alias}`, changeFrequency: 'weekly' as const, priority: 0.9 })),
    ...subs.filter((s) => s.n > 0).map((s) => ({ url: `${base}/product-category/${s.alias}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...products.map((p) => {
      const img = p.img ? imageUrl(p.img, 'product') : null;
      return { url: `${base}/product/${p.alias}`, lastModified: when(p.updated_at), priority: 0.7, ...(img ? { images: [img.startsWith('/') ? base + img : img] } : {}) };
    }),
    ...pages.map((p) => ({ url: `${base}/${p.slug}`, lastModified: when(p.updated_at) })),
    { url: `${base}/guides`, changeFrequency: 'monthly' as const, priority: 0.8 },
    ...GUIDES.map((g) => ({ url: `${base}/guides/${g.slug}`, changeFrequency: 'monthly' as const, priority: 0.8 })),
  ];
}
