import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GUIDES, guideBySlug } from '@/lib/guides';
import { getSettings, siteUrl } from '@/lib/settings';
import PageBanner, { JsonLd, breadcrumbJsonLd } from '@/components/layout/PageBanner';
import { faqJsonLd } from '@/lib/seo';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = guideBySlug((await params).slug);
  if (!g) return {};
  const s = await getSettings();
  return {
    title: g.title, description: g.description, alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { title: `${g.title} | ${s.store_name}`, description: g.description, type: 'article' },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function GuidePage({ params }: Props) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const s = await getSettings();
  const base = siteUrl();
  const others = GUIDES.filter((x) => x.slug !== g.slug);
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(base, [{ name: 'Guides', href: '/guides' }, { name: g.title }])} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Article', headline: g.title, description: g.description,
        url: `${base}/guides/${g.slug}`, inLanguage: 'en-PK',
        author: { '@type': 'Organization', name: s.store_name, url: base },
        publisher: { '@type': 'Organization', name: s.store_name, url: base, logo: { '@type': 'ImageObject', url: `${base}/brand/khaddar-virsa-logo-hq.png` } },
        about: { '@type': 'Thing', name: 'Khaddar fabric' },
      }} />
      {g.faqs.length > 0 && <JsonLd data={faqJsonLd(g.faqs)} />}
      <PageBanner title={g.title} crumbs={[{ name: 'Guides', href: '/guides' }, { name: g.title }]} />
      <div className="container-kk py-12 md:py-16">
        <article className="mx-auto max-w-[760px] rounded-[26px] border border-line bg-white p-7 shadow-[0_24px_60px_-44px_rgba(53,34,24,.5)] sm:p-10">
          <p className="text-[17px] leading-relaxed text-ink">{g.intro}</p>
          {g.sections.map((sec) => (
            <section key={sec.heading} className="mt-9">
              <h2 className="font-display text-[26px] leading-tight text-ink">{sec.heading}</h2>
              {sec.paragraphs?.map((p, i) => (
                <p key={i} className="mt-3 text-[15.5px] leading-relaxed text-ink-2">{p}</p>
              ))}
              {sec.bullets && (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-[15.5px] leading-relaxed text-ink-2">
                  {sec.bullets.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              )}
            </section>
          ))}
          {g.faqs.length > 0 && (
            <section className="mt-10 border-t border-line pt-8">
              <h2 className="font-display text-[26px] leading-tight text-ink">Common questions</h2>
              {g.faqs.map((f) => (
                <div key={f.q} className="mt-5">
                  <h3 className="text-[16px] font-semibold text-ink">{f.q}</h3>
                  <p className="mt-1.5 text-[15.5px] leading-relaxed text-ink-2">{f.a}</p>
                </div>
              ))}
            </section>
          )}
          <div className="mt-10 rounded-2xl bg-paper p-6 text-center">
            <p className="font-display text-[22px] text-ink">Shop {s.store_name} khaddar</p>
            <p className="mt-2 text-[14.5px] text-ink-2">
              Premium men&apos;s unstitched khaddar suits from Kamalia — 7 metres, 100% cotton,
              Cash on Delivery across Pakistan, 7-day return and exchange.
            </p>
            <Link href="/collection" className="btn-dark mt-5 inline-flex rounded-full px-6 py-3 text-[12px] font-semibold uppercase tracking-[0.18em]">
              Browse all suits
            </Link>
          </div>
        </article>
        <nav aria-label="More guides" className="mx-auto mt-10 max-w-[760px]">
          <h2 className="font-display text-[24px] text-ink">More khaddar guides</h2>
          <ul className="mt-4 space-y-2.5">
            {others.map((o) => (
              <li key={o.slug}>
                <Link href={`/guides/${o.slug}`} className="text-[15.5px] font-medium text-gold-dark underline-offset-4 hover:underline">{o.title}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}
