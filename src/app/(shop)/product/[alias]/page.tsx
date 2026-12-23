import { getT } from '@/lib/lang';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { bundleItems, descriptionParts, imageUrl, productByAlias, productMetaDescription, productMetaTitle, relatedProducts } from '@/lib/catalog';
import { getSettings, siteUrl } from '@/lib/settings';
import { discountPercent, unitPrice } from '@/lib/pricing';
import { SectionBar, JsonLd, breadcrumbJsonLd } from '@/components/layout/PageBanner';
import { ProductGrid, cartItemOf } from '@/components/product/ProductCard';
import ProductGallery from '@/components/product/ProductGallery';
import { ProductActions } from '@/components/product/CartButtons';
import { CheckIcon, ChevronDown, EyeIcon, ReturnIcon, TruckIcon } from '@/components/icons';
import PaymentLogos from '@/components/PaymentLogos';
import Stars from '@/components/product/Stars';
import { PixelEvent } from '@/components/MetaPixel';
import { CURRENCY, contentId } from '@/lib/pixel';
import { productReviews, reviewerName, reviewStars } from '@/lib/reviews';

type Props = { params: Promise<{ alias: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = (await productByAlias((await params).alias));
  if (!p) return {};
  // Admin-set meta wins; otherwise the helpers in lib/catalog.ts build a full
  // sentence from the product's own Fabric/Length details and real price.
  // (The old code took the description's first line verbatim, so KK-626 showed
  // up in search as just "• 100% Cotton Made".)
  const title = productMetaTitle(p);
  const price = unitPrice(p);
  const description = productMetaDescription(p, price, (await getSettings()).store_name);
  const img = imageUrl(p.img, 'product');
  return { title, description, alternates: { canonical: `/product/${p.alias}` },
    // OG type stays 'website': Next 15's Metadata OpenGraph type has no
    // 'product' variant, so 'product' fails typecheck.
    openGraph: { title, description, ...(p.img ? { images: [img] } : {}), type: 'website' },
    twitter: { card: 'summary_large_image', ...(p.img ? { images: [img] } : {}) } };
}

function youtubeId(url: string | null) {
  return url?.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)?.[1] ?? null;
}

export default async function ProductPage({ params }: Props) {
  const p = (await productByAlias((await params).alias));
  if (!p) notFound();
  const s = (await getSettings());
  const t = await getT();
  const price = unitPrice(p);
  const off = discountPercent(p);
  const freeShip = s.free_shipping_over > 0 && price >= s.free_shipping_over;
  const related = (await relatedProducts(p));
  const reviews = (await productReviews(p.id));
  const stars = reviewStars(reviews);
  // A bundle is an ordinary product that contains others; empty for every normal product.
  const inside = (await bundleItems(p.id));
  const separate = inside.reduce((a, x) => a + unitPrice(x), 0);
  const base = siteUrl();
  const crumbs = [
    { name: p.cat_name, href: `/main-category/${p.cat_alias}` },
    { name: p.sub_name, href: `/product-category/${p.sub_alias}` },
    { name: `${p.title} ${p.code ?? ''}`.trim() },
  ];
  // Product schema needs an absolute image URL; imageUrl() returns a relative
  // path for /uploads photos and the favicon when the product has no photo —
  // neither belongs in schema, so a photo-less product omits image entirely.
  const schemaImage = !p.img ? undefined
    : imageUrl(p.img, 'product').startsWith('/') ? base + imageUrl(p.img, 'product') : imageUrl(p.img, 'product');
  const { prose, specs, bullets } = descriptionParts(p.description);

  return (
    <>
      <PixelEvent event="ViewContent" data={{ content_type: 'product', content_ids: [contentId(p.id)],
        content_name: `${p.title} ${p.code ?? ''}`.trim(), content_category: p.sub_name, value: price, currency: CURRENCY }} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Product', name: `${p.title} ${p.code ?? ''}`.trim(), sku: p.code ?? String(p.id),
        // Schema description is always a clean full sentence (Search Console
        // flagged "Missing field description" Dec 16): the product's own
        // prose when it has some, otherwise the generated meta sentence.
        ...(schemaImage ? { image: [schemaImage] } : {}),
        description: prose.join(' ').trim().length >= 40 ? prose.join(' ').trim() : productMetaDescription(p, price, s.store_name),
        category: p.sub_name, brand: { '@type': 'Brand', name: s.store_name },
        offers: {
          '@type': 'Offer', url: `${base}/product/${p.alias}`, priceCurrency: 'PKR', price,
          availability: p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition',
          // Real policy from /return-policy: 7-day return/exchange in Pakistan,
          // customer care provides a courier return address. The shop pays
          // return shipping (free returns), confirmed by the owner Dec 23,
          // 2026 — so returnFees is FreeReturn, never a guessed fee.
          hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: 'PK',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: 7,
            returnMethod: 'https://schema.org/ReturnByMail',
            returnFees: 'https://schema.org/FreeReturn' },
          // Shipping rate from live Admin settings, never hardcoded: free when
          // the order threshold is met or no delivery charge is configured.
          shippingDetails: { '@type': 'OfferShippingDetails',
            shippingRate: { '@type': 'MonetaryAmount', currency: 'PKR',
              value: (s.free_shipping_over > 0 && price >= s.free_shipping_over) ? 0 : s.shipping_charges },
            shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'PK' } },
        },
        // Only real approved reviews, so Google never sees a rating the page does not show.
        ...(stars && {
          aggregateRating: { '@type': 'AggregateRating', ratingValue: stars.avg, reviewCount: stars.n, bestRating: 5, worstRating: 1 },
          review: reviews.slice(0, 10).map((r) => ({
            '@type': 'Review', author: { '@type': 'Person', name: reviewerName(r.name) },
            datePublished: r.created_at.slice(0, 10), reviewBody: r.body || undefined,
            reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          })),
        }),
      }} />
      <JsonLd data={breadcrumbJsonLd(base, crumbs)} />
      <nav aria-label={t('Breadcrumb')} className="border-b border-line bg-paper">
        <ol className="container-kk flex flex-wrap items-center gap-2 py-4 text-[12px] uppercase tracking-[0.18em] text-muted">
          {[{ name: t('Home'), href: '/' }, ...crumbs].map((c, i, all) => (
            <li key={i} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden className="text-line">/</span>}
              {'href' in c && c.href && i < all.length - 1
                ? <Link href={c.href} className="transition-colors hover:text-gold-dark">{c.name}</Link>
                : <span aria-current="page" className="text-ink">{c.name}</span>}
            </li>
          ))}
        </ol>
      </nav>

      <div className="container-kk grid gap-10 py-10 md:grid-cols-2 md:py-14 lg:gap-16">
        <div className="md:sticky md:top-[190px] md:self-start">
          <ProductGallery image={imageUrl(p.img, 'product')} alt={`${p.title} ${p.code ?? ''}`.trim()} youtubeId={youtubeId(p.youtube_link)} />
        </div>

        <div>
          <Link href={`/product-category/${p.sub_alias}`} className="eyebrow hover:text-ink">{p.sub_name}</Link>
          <h1 className="font-display mt-3 text-[36px] leading-[1.1] text-ink sm:text-[46px]">{`${p.title} ${p.code ?? ''}`.trim()}</h1>
          {p.code && <p className="mt-3 text-[13px] uppercase tracking-[0.2em] text-muted">{t('Code')} · <span className="text-ink-2">{p.code}</span></p>}
          {stars && (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-[14px] text-ink-2 hover:text-gold-dark">
              <Stars value={stars.avg} /> {stars.avg} · {stars.n} {t(stars.n === 1 ? 'review' : 'reviews')}
            </a>
          )}

          <div className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-2 border-y border-line py-5">
            <span className="font-display text-[34px] leading-none text-ink">Rs {price.toLocaleString()}</span>
            {off > 0 && <del className="text-[18px] text-muted">Rs {p.price.toLocaleString()}</del>}
            {off > 0 && <span className="rounded-full bg-sale/10 px-3 py-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-sale">{t('Save')} Rs {(p.price - price).toLocaleString()} · {off}%</span>}
          </div>

          {inside.length > 0 && (
            <p className="mt-4 text-[15px] text-ink-2">
              <a href="#inside" className="font-semibold text-gold-dark underline decoration-gold/40 underline-offset-4">{inside.length} {t('pieces in this deal')}</a>
              {separate > price && <> · {t('Save')} Rs {(separate - price).toLocaleString()} {t('against buying them separately')}</>}
            </p>
          )}

          <p className="mt-5 flex items-center gap-2.5 text-[15px]">
            <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${p.in_stock ? 'bg-green-600 shadow-[0_0_0_4px_rgba(22,163,74,.15)]' : 'bg-sale'}`} />
            {p.in_stock ? <span className="font-medium text-green-800">{t('In stock, ready to ship')}</span> : <span className="font-medium text-sale">{t('Out of stock')}</span>}
          </p>

          <div className="mt-6">
            {p.in_stock ? <ProductActions item={cartItemOf(p)} />
              : <p className="rounded-full border border-line py-4 text-center text-[13px] font-semibold uppercase tracking-[0.2em] text-muted">{t('Currently unavailable')}</p>}
          </div>

          <ul className="mt-8 grid gap-3 rounded-2xl bg-soft p-5 text-[15px] text-ink-2 sm:grid-cols-2">
            <li className="flex items-start gap-3"><CheckIcon className="mt-1 h-4 w-4 shrink-0 text-gold-dark" /> {t('Cash on Delivery across Pakistan')}</li>
            <li className="flex items-start gap-3"><TruckIcon className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" />
              {freeShip ? t('Free delivery on this piece')
                : s.free_shipping_over > 0 ? `${t('Free delivery on orders above')} Rs ${s.free_shipping_over.toLocaleString()}`
                : s.shipping_charges > 0 ? `${t('Delivery')} Rs ${s.shipping_charges.toLocaleString()}` : t('Delivered to your door')}
            </li>
            <li className="flex items-start gap-3"><EyeIcon className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" /> {t('Open the parcel and check before you pay')}</li>
            <li className="flex items-start gap-3"><ReturnIcon className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" /> {t('7 day return and exchange')}</li>
          </ul>

          <details open className="group mt-8 border-t border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between py-5 text-[13px] font-semibold uppercase tracking-[0.22em] text-ink">
              {t('Description')} <ChevronDown className="h-4 w-4 text-gold-dark transition-transform group-open:rotate-180" />
            </summary>
            <div className="pb-6">
              {prose.map((l, i) => <p key={i} className="mb-3 text-[16px] leading-[1.8] text-body">{l}</p>)}
              {specs.length > 0 && (
                <dl className="mt-4 overflow-hidden rounded-xl border border-line text-[15px]">
                  {specs.map(([k, v], i) => (
                    <div key={i} className="grid grid-cols-[minmax(104px,36%)_1fr] border-b border-line last:border-0 odd:bg-soft/60">
                      <dt className="px-4 py-2.5 font-medium text-ink">{k}</dt>
                      <dd className="px-4 py-2.5 text-ink-2">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {bullets.length > 0 && (
                <ul className="mt-4 grid gap-2">
                  {bullets.map((b, i) => <li key={i} className="flex gap-3 text-[15px] text-ink-2"><span aria-hidden className="mt-[11px] h-px w-4 shrink-0 bg-gold" />{b}</li>)}
                </ul>
              )}
            </div>
          </details>
          <div className="border-t border-line pt-6"><PaymentLogos /></div>
        </div>
      </div>

      {inside.length > 0 && (
        <section id="inside" className="container-kk mb-16 scroll-mt-32">
          <SectionBar title="What is inside this deal" />
          <p className="-mt-4 mb-6 text-[15px] text-ink-2">
            {t('Bought separately')} Rs {separate.toLocaleString()} · {t('in this deal')} <span className="font-semibold text-ink">Rs {price.toLocaleString()}</span>
            {separate > price && <span className="font-semibold text-sale"> · {t('you save')} Rs {(separate - price).toLocaleString()}</span>}
          </p>
          <ProductGrid products={inside} sale={{ title: s.sale_title, color: s.sale_color }} />
        </section>
      )}

      {reviews.length > 0 && stars && (
        <section id="reviews" className="container-kk mb-16 scroll-mt-32">
          <SectionBar title="Customer Reviews" />
          <p className="-mt-4 mb-6 flex items-center gap-3 text-[15px] text-ink-2">
            <Stars value={stars.avg} className="h-5 w-5" /> {stars.avg} {t('out of 5')} · {stars.n} {t(stars.n === 1 ? 'review' : 'reviews')}
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <article key={r.id} className="rounded-2xl border border-line bg-white p-5">
                <div className="flex items-center gap-3">
                  <Stars value={r.rating} />
                  <p className="text-[14px] font-semibold text-ink">{reviewerName(r.name)}</p>
                  <span className="ml-auto text-[12px] text-muted">{r.created_at.slice(0, 10)}</span>
                </div>
                {r.body && <p className="mt-3 text-[15px] leading-[1.7] text-body">{r.body}</p>}
                <p className="mt-3 text-[12px] uppercase tracking-[0.14em] text-muted">{t('Verified purchase')}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="container-kk mb-20 mt-6">
          <SectionBar title="Related Products" href={`/product-category/${p.sub_alias}`} />
          <ProductGrid products={related} sale={{ title: s.sale_title, color: s.sale_color }} />
        </section>
      )}
    </>
  );
}
