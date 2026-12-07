import 'server-only';
import { cache } from 'react';
import { db } from './db';
import { searchWords } from './search';
import { truncateMeta } from './seo';

export type Category = { id: number; name: string; alias: string; meta_title: string | null; meta_description: string | null; status: number; order_no: number };
export type SubCategory = {
  id: number; category_id: number; name: string; alias: string; description: string | null; img: string | null;
  meta_title: string | null; meta_description: string | null; status: number; featured: number; order_no: number; home_order_no: number;
};
export type Product = {
  id: number; sub_category_id: number; alias: string; title: string; description: string; price: number; sale_price: number | null;
  img: string | null; code: string | null; in_stock: number; stock: number | null; on_sale: number; youtube_link: string | null;
  hidden: number; premium: number; meta_title: string | null; meta_description: string | null; created_at: string; updated_at: string;
};
export type ProductRow = Product & { sub_name: string; sub_alias: string; cat_name: string; cat_alias: string };

const IMAGE_BASE = (process.env.REFERENCE_IMAGE_BASE || 'https://kamaliakhaddar.pk/image/upload').replace(/\/$/, '');

/** Seeded rows hold a bare file name served by the reference image host; uploaded images hold a /uploads/... path. */
export function imageUrl(img: string | null | undefined, folder: 'product' | 'sub_cat', size?: string) {
  if (!img) return '/brand/favicon.svg';
  if (img.startsWith('/') || img.startsWith('http')) return img;
  return `${IMAGE_BASE}/${folder}/${img}${size ? `?p=${size}` : ''}`;
}

const PRODUCT_SELECT = `SELECT p.*, s.name sub_name, s.alias sub_alias, c.name cat_name, c.alias cat_alias
  FROM products p JOIN sub_categories s ON s.id = p.sub_category_id JOIN categories c ON c.id = s.category_id AND c.status = 1`; // a category switched off in admin hides its products everywhere in the shop
// Same rule as unitPrice() in pricing.ts: a sale price counts only when it is below the price.
const PRICE = 'CASE WHEN p.sale_price > 0 AND p.sale_price < p.price THEN p.sale_price ELSE p.price END';
// Shop default: cheapest first (in-stock pieces before sold-out ones), newest first among equal prices.
const AVAILABLE_FIRST = `p.in_stock DESC, ${PRICE} ASC, p.id DESC`;
// Category listings: Premium products (premium = position, 1 = first; 0 = not premium) come before everything else.
const PREMIUM_FIRST = `(p.premium = 0), p.premium, ${AVAILABLE_FIRST}`;

// cache(): header, footer and pages share one navigation read per request.
export const navigation = cache(async () => {
  const [cats, subs] = (await Promise.all([
    db().prepare('SELECT * FROM categories WHERE status = 1 ORDER BY order_no, id').all(),
    db().prepare('SELECT * FROM sub_categories WHERE status = 1 ORDER BY order_no, id').all(),
  ])) as [Category[], SubCategory[]];
  return cats.map((c) => ({ ...c, subs: subs.filter((s) => s.category_id === c.id) }));
});

/** First in-stock product photos of a category, for homepage banners. */
export async function categoryPhotos(categoryId: number, limit = 2) {
  const rows = (await db().prepare(`SELECT p.img FROM products p JOIN sub_categories s ON s.id = p.sub_category_id
    WHERE s.category_id = ? AND p.hidden = 0 AND p.in_stock = 1 AND p.img IS NOT NULL AND p.img != '' ORDER BY ${AVAILABLE_FIRST} LIMIT ?`)
    .all(categoryId, limit)) as { img: string }[];
  return rows.map((r) => r.img);
}

export async function categoryByAlias(alias: string) {
  return (await db().prepare('SELECT * FROM categories WHERE alias = ? AND status = 1').get(alias)) as Category | undefined;
}

export async function subCategoryByAlias(alias: string) {
  // A sub-category switched off in admin must 404 like a disabled main category,
  // not keep rendering (and being indexed) with its products hidden from the nav.
  return (await db().prepare(`SELECT s.*, c.name cat_name, c.alias cat_alias FROM sub_categories s JOIN categories c ON c.id = s.category_id
    WHERE s.alias = ? AND c.status = 1 AND s.status = 1`).get(alias)) as (SubCategory & { cat_name: string; cat_alias: string }) | undefined;
}

/** Main category page: every sub-category that has visible products, grouped like the reference. */
export async function categorySections(categoryId: number) {
  const subs = (await db().prepare('SELECT * FROM sub_categories WHERE category_id = ? ORDER BY order_no, id').all(categoryId)) as SubCategory[];
  const prods = (await db().prepare(`${PRODUCT_SELECT} WHERE s.category_id = ? AND p.hidden = 0 ORDER BY ${PREMIUM_FIRST}`).all(categoryId)) as ProductRow[];
  return {
    premium: prods.filter((p) => p.premium > 0),
    sections: subs.map((s) => ({ sub: s, products: prods.filter((p) => p.sub_category_id === s.id) })).filter((x) => x.products.length),
  };
}

export type Sort = 'price-asc' | 'latest' | 'price-desc' | 'discount' | 'a-z';
const SORTS: Record<Sort, string> = {
  'price-asc': PREMIUM_FIRST,
  latest: 'p.in_stock DESC, p.id DESC',
  'price-desc': `p.in_stock DESC, ${PRICE} DESC, p.id DESC`,
  discount: `p.in_stock DESC, (1.0 - ${PRICE} * 1.0 / p.price) DESC`,
  // The colour is in the code ("ASW-52 Navy Blue"), so it sorts after the title to keep one design together.
  'a-z': 'p.in_stock DESC, p.title COLLATE NOCASE, IFNULL(p.code, \'\') COLLATE NOCASE, p.id',
};

export async function subCategoryProducts(subId: number, sort: Sort = 'price-asc', inStockOnly = false) {
  return (await db().prepare(`${PRODUCT_SELECT} WHERE p.sub_category_id = ? AND p.hidden = 0 ${inStockOnly ? 'AND p.in_stock = 1' : ''}
    ORDER BY ${SORTS[sort] ?? PREMIUM_FIRST}`).all(subId)) as ProductRow[];
}

/** The whole catalogue on one page, with no category split: the /collection listing. */
export async function allProducts(sort: Sort = 'a-z', inStockOnly = false) {
  return (await db().prepare(`${PRODUCT_SELECT} WHERE p.hidden = 0 ${inStockOnly ? 'AND p.in_stock = 1' : ''}
    ORDER BY ${SORTS[sort] ?? SORTS['a-z']}`).all()) as ProductRow[];
}

export async function productByAlias(alias: string) {
  return (await db().prepare(`${PRODUCT_SELECT} WHERE p.alias = ? AND p.hidden = 0`).get(alias)) as ProductRow | undefined;
}

export async function relatedProducts(p: Product, limit = 8) {
  return (await db().prepare(`${PRODUCT_SELECT} WHERE p.sub_category_id = ? AND p.id != ? AND p.hidden = 0 ORDER BY ${AVAILABLE_FIRST} LIMIT ?`)
    .all(p.sub_category_id, p.id, limit)) as ProductRow[];
}

/**
 * The pieces inside a bundle product, as ordinary product rows: a bundle is a normal product with one
 * combined price, so the cart, checkout and orders need to know nothing about bundles.
 */
export async function bundleItems(bundleId: number) {
  return (await db().prepare(`${PRODUCT_SELECT} JOIN bundle_items b ON b.product_id = p.id
    WHERE b.bundle_id = ? AND p.hidden = 0 ORDER BY ${AVAILABLE_FIRST}`).all(bundleId)) as ProductRow[];
}

/**
 * Splits a product description into the three things the page shows: "Fabric: Khaddar" lines become the
 * details table (that is where the cutting, length and width go), other bulleted lines become a list, the
 * rest is prose. The key is kept short so an ordinary sentence with a colon in it stays prose.
 */
const SPEC = /^([^:]{2,28})[ \t]*:[ \t]*(\S.*)$/;
const BULLET = /^[\u2022\u2023\u25e6\u00b7\u00ad\-*]+[ \t]*/;
/** "Length: 7 Meters & Width: 1 Yard" is two details; "Fabric: Wash & Wear" is one. Only split when the right half is itself a detail. */
function splitSpecs(line: string): string[] {
  const at = line.search(/[ \t]+[&|][ \t]+/);
  if (at < 0) return [line];
  const right = line.slice(at).replace(/^[ \t]+[&|][ \t]+/, '');
  return SPEC.test(right) ? [line.slice(0, at), ...splitSpecs(right)] : [line];
}
export function descriptionParts(description: string) {
  const prose: string[] = [];
  const specs: [string, string][] = [];
  const bullets: string[] = [];
  for (const line of description.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const body = line.replace(BULLET, '');
    const parts = splitSpecs(body).map((p) => p.match(SPEC));
    // A "Length: 7 Meters" line is a detail wherever the shop owner wrote it, bulleted or not.
    if (parts.every((m) => m)) parts.forEach((m) => specs.push([m![1].trim(), m![2].trim()]));
    else if (BULLET.test(line)) bullets.push(body);
    else prose.push(body);
  }
  return { prose, specs, bullets };
}

/**
 * Search title for a product page, used only when the admin has not set a
 * meta_title. The product's own title/code are never changed — this is metadata
 * only. The "Men's Unstitched Khaddar Suit" phrase is added only for khaddar /
 * khaddi pieces, so a shawl or wash & wear piece never gets a wrong label.
 */
export function productMetaTitle(p: ProductRow): string {
  if (p.meta_title?.trim()) return p.meta_title.trim();
  const title = `${p.title} ${p.code ?? ''}`.trim();
  const isKhaddar = /khaddar|khaddi/i.test(`${p.cat_name} ${p.sub_name}`);
  return isKhaddar ? `${title} — Men's Unstitched Khaddar Suit` : title;
}

/**
 * Search description for a product page, used only when the admin has not set
 * a meta_description. The old fallback took the first line of the description
 * verbatim ("• 100% Cotton Made") and never reached the richer sentence after
 * it, so search results showed a bullet fragment. This builds one full
 * sentence from the product's own Fabric / Length details, its real price and
 * Cash on Delivery — no price, stock or title data is changed.
 */
export function productMetaDescription(p: ProductRow, price: number, storeName: string): string {
  if (p.meta_description?.trim()) return truncateMeta(p.meta_description, 160);
  const { specs } = descriptionParts(p.description);
  const spec = (key: string) => specs.find(([k]) => k.toLowerCase() === key.toLowerCase())?.[1];
  const fabric = spec('Fabric');
  const length = spec('Length') ?? spec('Fabric length') ?? spec('Measurement');
  const title = `${p.title} ${p.code ?? ''}`.trim();
  let desc = `Buy ${title} — men's unstitched khaddar suit`;
  if (fabric) desc += ` in ${fabric}`;
  if (length) desc += `, ${length}`;
  desc += `. Rs ${price.toLocaleString()} at ${storeName}. Cash on Delivery across Pakistan.`;
  return truncateMeta(desc, 160);
}

/** The pieces an admin picked for a bundle: real ids only, no duplicates, never the bundle itself. */
export function bundleChoice(raw: unknown[], selfId: number | null) {
  return [...new Set(raw.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n !== selfId))].slice(0, 12);
}

/** Homepage Best sellers: Premium products from every category, in their admin position. */
export async function bestSellers(limit = 8) {
  return (await db().prepare(`${PRODUCT_SELECT} WHERE p.premium > 0 AND p.hidden = 0 ORDER BY ${PREMIUM_FIRST} LIMIT ?`).all(limit)) as ProductRow[];
}

export async function saleProducts() {
  return (await db().prepare(`${PRODUCT_SELECT} WHERE p.on_sale = 1 AND p.hidden = 0 ORDER BY ${AVAILABLE_FIRST}`).all()) as ProductRow[];
}

/**
 * Products whose title, code (with or without "-"), sub-category or category contain every word.
 * If nothing matches all words, falls back to products matching the most words (partial: true).
 */
export async function searchProducts(q: string, limit = 60): Promise<{ products: ProductRow[]; partial: boolean }> {
  const words = searchWords(q);
  if (!words.length) return { products: [], partial: false };
  const hay = `LOWER(p.title || ' ' || REPLACE(IFNULL(p.code, ''), '-', ' ') || ' ' || REPLACE(IFNULL(p.code, ''), '-', '') || ' ' || s.name || ' ' || c.name)`;
  const likes = words.map(() => `(${hay} LIKE ?)`);
  const args = words.map((w) => `%${w}%`);
  const all = (await db().prepare(`${PRODUCT_SELECT} WHERE p.hidden = 0 AND ${likes.join(' AND ')} ORDER BY ${AVAILABLE_FIRST} LIMIT ?`)
    .all(...args, limit)) as ProductRow[];
  if (all.length || words.length < 2) return { products: all, partial: false };
  const some = (await db().prepare(`${PRODUCT_SELECT} WHERE p.hidden = 0 AND (${likes.join(' OR ')}) ORDER BY (${likes.join(' + ')}) DESC, ${AVAILABLE_FIRST} LIMIT ?`)
    .all(...args, ...args, limit)) as ProductRow[];
  return { products: some, partial: some.length > 0 };
}

export async function productsByIds(ids: number[]) {
  const clean = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);
  if (!clean.length) return [];
  return (await db().prepare(`${PRODUCT_SELECT} WHERE p.hidden = 0 AND p.id IN (${clean.map(() => '?').join(',')}) ORDER BY ${AVAILABLE_FIRST}`).all(...clean)) as ProductRow[];
}

export async function homeSections(perSection = 8) {
  const subs = (await db().prepare('SELECT * FROM sub_categories WHERE featured = 1 ORDER BY home_order_no, order_no').all()) as SubCategory[];
  const q = db().prepare(`${PRODUCT_SELECT} WHERE p.sub_category_id = ? AND p.hidden = 0 ORDER BY ${PREMIUM_FIRST} LIMIT ?`);
  const sections = await Promise.all(subs.map(async (s) => ({ sub: s, products: (await q.all(s.id, perSection)) as ProductRow[] })));
  return sections.filter((x) => x.products.length);
}

export async function sitemapEntries() {
  const d = db();
  return {
    categories: (await d.prepare('SELECT alias FROM categories WHERE status = 1').all()) as { alias: string }[],
    // Disabled sub-categories never reach the sitemap, and neither do empty ones:
    // a 0-product category page is a thin 200 that wastes crawl budget and risks
    // "Crawled – currently not indexed". n = visible (non-hidden) products.
    // Products themselves are NOT filtered on sub-category status here: the live
    // DB's bundle sub-category status is unverified, and dropping live product
    // URLs from the sitemap while their pages stay up would weaken them.
    subs: (await d.prepare(`SELECT s.alias, COUNT(p.id) n FROM sub_categories s
      JOIN categories c ON c.id = s.category_id AND c.status = 1
      LEFT JOIN products p ON p.sub_category_id = s.id AND p.hidden = 0
      WHERE s.status = 1 GROUP BY s.id`).all()) as { alias: string; n: number }[],
    products: (await d.prepare(`SELECT p.alias, p.img, p.updated_at FROM products p JOIN sub_categories s ON s.id = p.sub_category_id JOIN categories c ON c.id = s.category_id AND c.status = 1 WHERE p.hidden = 0`).all()) as { alias: string; img: string | null; updated_at: string }[],
  };
}
