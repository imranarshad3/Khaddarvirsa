import { cache } from 'react';
import 'server-only';
import { db, tx } from './db';
import { DEFAULT_SEO_DESCRIPTION, DEFAULT_SEO_TITLE } from './seo';

export type Settings = {
  store_name: string;
  top_bar_text: string[];
  sale_title: string;
  sale_color: string;
  /** Today's sale page: menu link on/off, hero text and photo, optional end time (ISO) for the countdown. */
  sale_enabled: boolean;
  sale_headline: string;
  sale_text: string;
  sale_banner: string;
  sale_ends_at: string;
  /** Show the headline and countdown as a deal strip above the header on every page. */
  sale_bar: boolean;
  /** Slugs of Admin → Pages entries linked from the menus, in order. */
  menu_pages: string[];
  shipping_charges: number;
  free_shipping_over: number;
  contact: { address: string[]; email: string[]; phone: string[] };
  whatsapp_number: string;
  social: { key: string; name: string; link: string }[];
  bank_details: { account_title: string; bank: string; account_number: string; iban: string }[];
  bank_note: string;
  /** Easypaisa wallet. An empty number hides the option at checkout. */
  easypaisa: { title: string; number: string };
  sliders: { img: string; link: string }[];
  /** Homepage copy and hero photos the admin can edit. Empty means "use the built-in wording", which is translated to Urdu; admin text is shown as typed. */
  home_hero: { title: string; text: string }[];
  home_perks: { title: string; text: string }[];
  home_craft_title: string;
  home_craft_text: string;
  home_hero_photos: { img: string; focus: number }[];
  seo_title: string;
  seo_description: string;
  /** Order notifications. Recipients and switches live here; API credentials stay in server env vars. */
  notify_email_enabled: boolean;
  notify_email_to: string;
  notify_whatsapp_enabled: boolean;
  notify_whatsapp_to: string;
};

const DEFAULTS: Settings = {
  store_name: 'Khaddar Virsa', top_bar_text: [], sale_title: 'Sale', sale_color: '#B70000',
  sale_enabled: true, sale_headline: '', sale_text: '', sale_banner: '', sale_ends_at: '', sale_bar: false, menu_pages: [],
  shipping_charges: 0, free_shipping_over: 0, contact: { address: [], email: [], phone: [] }, whatsapp_number: '',
  social: [], bank_details: [], bank_note: '', easypaisa: { title: '', number: '' }, sliders: [],
  home_hero: [], home_perks: [], home_craft_title: '', home_craft_text: '', home_hero_photos: [],
  // Fallback only: the live values live in the DB (Admin → Settings → Search engines).
  // Kept in sync with the seed in lib/db.ts and the copy in docs/seo.md.
  seo_title: DEFAULT_SEO_TITLE, seo_description: DEFAULT_SEO_DESCRIPTION,
  // Email on by default: that is what the shop did before these switches existed. WhatsApp needs an approved template first.
  notify_email_enabled: true, notify_email_to: '', notify_whatsapp_enabled: false, notify_whatsapp_to: '',
};

// cache(): one settings read per request, however many components ask for it.
export const getSettings = cache(async (): Promise<Settings> => {
  const rows = (await db().prepare('SELECT key, value FROM settings').all()) as { key: string; value: string }[];
  const out: Record<string, unknown> = { ...DEFAULTS };
  for (const r of rows) out[r.key] = JSON.parse(r.value);
  return out as Settings;
});

export async function saveSettings(patch: Partial<Settings>) {
  await tx(async (d) => {
    const st = d.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    for (const [k, v] of Object.entries(patch)) if (k in DEFAULTS) await st.run(k, JSON.stringify(v));
  });
}

/**
 * Admin -> Homepage rows, written as "title | text" lines. Blank rows are dropped and each field is
 * capped, so one long paste cannot wreck the hero or the perks strip.
 */
export const homeTextRows = (rows: string[][], titleMax = 120, textMax = 240) =>
  rows
    .filter((r) => (r[0] || '').trim())
    .slice(0, 8)
    .map((r) => ({ title: r[0].trim().slice(0, titleMax), text: (r[1] || '').trim().slice(0, textMax) }));

/** Admin -> Homepage photo rows, written as "url | focus%". An empty or unreadable focus means the centre. */
export const homePhotoRows = (rows: string[][]) =>
  rows
    .filter((r) => (r[0] || '').trim())
    .slice(0, 8)
    .map((r) => {
      const raw = (r[1] || '').trim();
      const n = Math.round(Number(raw));
      return { img: r[0].trim(), focus: raw && Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50 };
    });

export const whatsappLink = (n: string) => `https://wa.me/${n.replace(/\D/g, '').replace(/^0/, '92')}`;

export function siteUrl() {
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL; // set by Vercel, so preview builds still point canonicals at the live domain
  return (process.env.SITE_URL || (prod ? `https://${prod}` : 'http://localhost:3000')).replace(/\/$/, '');
}
