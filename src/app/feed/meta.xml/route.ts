import { allProducts, imageUrl } from '@/lib/catalog';
import { getSettings, siteUrl } from '@/lib/settings';
import { CURRENCY, contentId } from '@/lib/pixel';

export const dynamic = 'force-dynamic'; // the catalogue, prices and stock are edited live from the admin panel

const esc = (v: string) => v.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Product feed (RSS 2.0 with Google's g: fields). The same URL serves Meta
 * Commerce Manager and Google Merchant Center free listings. g:id must
 * match the pixel's content_ids or events match no product, so both come
 * from contentId(). Shipping comes from live Admin settings, never
 * hardcoded; gender/age/material are catalogue facts (men's cotton suits).
 */
export async function GET() {
  const base = siteUrl();
  const s = await getSettings();
  const products = (await allProducts('latest')).filter((p) => !p.hidden);
  const abs = (u: string) => (u.startsWith('/') ? base + u : u);

  const items = products.map((p) => {
    const sale = p.sale_price && p.sale_price < p.price ? p.sale_price : null;
    return `<item>
<g:id>${contentId(p.id)}</g:id>
<title>${esc(`${p.title} ${p.code ?? ''}`.trim())}</title>
<description>${esc(p.description?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() || `${p.title} — ${s.store_name}`)}</description>
<link>${base}/product/${p.alias}</link>
<g:image_link>${esc(abs(imageUrl(p.img, 'product')))}</g:image_link>
<g:availability>${p.in_stock ? 'in stock' : 'out of stock'}</g:availability>
<g:condition>new</g:condition>
<g:price>${p.price} ${CURRENCY}</g:price>${sale ? `\n<g:sale_price>${sale} ${CURRENCY}</g:sale_price>` : ''}
<g:brand>${esc(s.store_name)}</g:brand>
<g:product_type>${esc(`${p.cat_name} > ${p.sub_name}`)}</g:product_type>${p.code ? `\n<g:mpn>${esc(p.code)}</g:mpn>` : ''}
<g:gender>male</g:gender>
<g:age_group>adult</g:age_group>
<g:material>Cotton</g:material>
<g:shipping><g:country>PK</g:country><g:price>${(s.free_shipping_over > 0 && (sale ?? p.price) >= s.free_shipping_over) ? 0 : s.shipping_charges} ${CURRENCY}</g:price></g:shipping>
</item>`;
  });

  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>
<title>${esc(s.store_name)}</title>
<link>${base}</link>
<description>${esc(s.seo_description || s.store_name)}</description>
${items.join('\n')}
</channel></rss>`, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
