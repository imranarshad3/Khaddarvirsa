import { Fragment } from 'react';
import { getT } from '@/lib/lang';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getSettings, siteUrl } from '@/lib/settings';
import Link from 'next/link';
import PageBanner, { JsonLd, breadcrumbJsonLd } from '@/components/layout/PageBanner';
import HelpNav from '@/components/layout/HelpNav';
import { whatsappLink } from '@/lib/settings';
import { faqJsonLd, parseFaqBody, truncateMeta } from '@/lib/seo';
import { PhoneIcon, WhatsappIcon } from '@/components/icons';

type Page = { slug: string; title: string; body: string; meta_description: string | null };
type Props = { params: Promise<{ page: string }> };

const getPage = async (slug: string) => (await db().prepare('SELECT * FROM pages WHERE slug = ?').get(slug)) as Page | undefined;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getPage((await params).page);
  if (!p) return {};
  // Admin-set meta wins; otherwise the page's own opening text is the
  // description, instead of leaving About / FAQ / policy pages with no
  // description at all. Empty pages stay noindex (as before).
  const description = p.meta_description?.trim()
    || (p.body.trim() ? truncateMeta(p.body.replace(/^#\s+/gm, '').replace(/^-\s+/gm, ''), 160) : undefined);
  return { title: p.title, description, alternates: { canonical: `/${p.slug}` }, robots: p.body ? undefined : { index: false },
    ...(description ? { openGraph: { title: `${p.title} | Khaddar Virsa`, description } } : {}) };
}

/** Content pages (About, FAQ, policies, locations) edited in Admin → Pages. Body is plain text; blank lines make paragraphs. */
export default async function ContentPage({ params }: Props) {
  const p = await getPage((await params).page);
  if (!p) notFound();
  const s = (await getSettings());
  const t = await getT();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(siteUrl(), [{ name: p.title }])} />
      {p.slug === 'faq' && parseFaqBody(p.body).length > 0 && <JsonLd data={faqJsonLd(parseFaqBody(p.body))} />}
      <PageBanner title={p.title} crumbs={[{ name: p.title }]} />
      <div className="container-kk mt-10 grid gap-8 md:mt-14 lg:grid-cols-[1fr_300px]">
        <article className="rounded-[26px] border border-line bg-white p-6 shadow-[0_24px_60px_-44px_rgba(53,34,24,.5)] sm:p-10">
          {p.body ? <div className="prose-kk">{renderBody(p.body)}</div> : (
            // No text yet: say so honestly and offer the fastest ways to get an answer.
            <div className="py-6 text-center">
              <p className="font-display text-[28px] text-ink">{t('This page is coming soon')}</p>
              <p className="mx-auto mt-3 max-w-[460px] text-[16px]">{t('We are writing it now. Until then, our team will happily answer any question directly.')}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                {s.whatsapp_number && <a href={whatsappLink(s.whatsapp_number)} target="_blank" rel="noopener" className="btn-dark rounded-full"><WhatsappIcon className="h-4 w-4" /> {t('WhatsApp us')}</a>}
                {s.contact.phone[0] && <a href={`tel:+${s.contact.phone[0].replace(/\D/g, '')}`} className="btn-line rounded-full"><PhoneIcon className="h-4 w-4" /> {t('Call')} {s.contact.phone[0]}</a>}
              </div>
              <Link href="/contact" className="mt-6 inline-block text-[14px] text-gold underline-offset-4 hover:underline">{t('All contact options')}</Link>
            </div>
          )}
        </article>
        <aside className="lg:sticky lg:top-28 lg:self-start"><HelpNav current={`/${p.slug}`} /></aside>
      </div>
    </>
  );
}

/** Plain-text page body: blank line = paragraph, "# " = heading, "- " lines = list. */
function renderBody(body: string) {
  return body.trim().split(/\n\s*\n/).map((block, i) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    // A heading often shares its block with the text that follows it (Admin
    // authors write "# Heading" then the paragraph/list on the next line with
    // no blank line). The old code rendered only the heading and silently
    // dropped the rest — that is why FAQ answers and several policy/location
    // sections never appeared on the live site although the text existed in
    // Admin. Keep the heading AND render what follows it.
    const heading = lines[0].startsWith('# ') ? lines[0].slice(2) : null;
    const rest = heading ? lines.slice(1) : lines;
    const content = rest.length ? (
      rest.every((l) => l.startsWith('- '))
        ? <ul>{rest.map((l, j) => <li key={j}>{l.slice(2)}</li>)}</ul>
        : <p>{rest.map((l, j) => <span key={j}>{j > 0 && <br />}{l}</span>)}</p>
    ) : null;
    return heading ? (
      <Fragment key={i}><h2>{heading}</h2>{content}</Fragment>
    ) : (
      <Fragment key={i}>{content}</Fragment>
    );
  });
}
