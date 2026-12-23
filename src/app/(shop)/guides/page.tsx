import type { Metadata } from 'next';
import Link from 'next/link';
import { GUIDES } from '@/lib/guides';
import { getSettings, siteUrl } from '@/lib/settings';
import PageBanner, { JsonLd, breadcrumbJsonLd } from '@/components/layout/PageBanner';
import { itemListJsonLd } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const title = 'Khaddar Guides — Fabric, Styling & Winter Wear';
  const description = `Guides to Kamalia khaddar from ${s.store_name}: what khaddar fabric is, how to style it in winter, how to choose a winter outfit in Pakistan, and khaddar vs linen.`;
  return { title, description, alternates: { canonical: '/guides' }, openGraph: { title: `${title} | ${s.store_name}`, description } };
}

/** Content hub index — the guides are the site's answer-engine surface. */
export default async function GuidesPage() {
  const base = siteUrl();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(base, [{ name: 'Guides', href: '/guides' }])} />
      <JsonLd data={itemListJsonLd(base, 'Khaddar guides', GUIDES.map((g) => ({ name: g.title, path: `/guides/${g.slug}` })))} />
      <PageBanner title="Khaddar Guides" crumbs={[{ name: 'Guides' }]}
        subtitle="What khaddar is, how to wear it in a Pakistani winter, and how to choose well — from Kamalia, the home of handloom khaddar." />
      <div className="container-kk py-12 md:py-16">
        <div className="grid gap-6 md:grid-cols-2">
          {GUIDES.map((g) => (
            <article key={g.slug} className="rounded-[26px] border border-line bg-white p-7 shadow-[0_24px_60px_-44px_rgba(53,34,24,.5)] sm:p-9">
              <h2 className="font-display text-[26px] leading-tight text-ink">
                <Link href={`/guides/${g.slug}`} className="hover:text-gold-dark">{g.title}</Link>
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{g.description}</p>
              <Link href={`/guides/${g.slug}`} className="mt-5 inline-block text-[12px] font-semibold uppercase tracking-[0.2em] text-gold hover:text-ink">
                Read the guide →
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-10 text-center text-[15px] text-ink-2">
          Ready to shop? <Link href="/collection" className="font-semibold text-gold-dark underline-offset-4 hover:underline">Browse all khaddar suits</Link> — 7 metres, 100% cotton, Cash on Delivery across Pakistan.
        </p>
      </div>
    </>
  );
}
