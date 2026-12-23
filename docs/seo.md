# SEO — Khaddar Virsa

Status after the `seo-complete-dec6` fix pack (Dec 6, 2026): the technical base
is sound, but Google had not indexed the site at all (`site:khaddarvirsa.store`
= 0 results). The remaining work is mostly account / admin steps, not code.

## What the code now does

- **Product meta (the main fix).** `generateMetadata` in
  `src/app/(shop)/product/[alias]/page.tsx` used to take the description's
  first line verbatim, so KK-626 showed in search as just
  "• 100% Cotton Made". `productMetaDescription()` in `src/lib/catalog.ts`
  now builds one full sentence from the product's own Fabric / Length
  details, its real price and Cash on Delivery, capped at 160 characters
  (`truncateMeta()` in `src/lib/seo.ts`). Admin-set `meta_title` /
  `meta_description` always win. No price, stock or product-title data changed.
- **Homepage fallbacks.** Shared copy in `src/lib/seo.ts`
  (`DEFAULT_SEO_TITLE` / `DEFAULT_SEO_DESCRIPTION`, within the admin caps of
  70 / 170 characters) is now the fallback in `src/app/layout.tsx`, the
  settings defaults (`src/lib/settings.ts`) and the first-run seed
  (`src/lib/db.ts`). Open Graph / Twitter descriptions were added too.
- **Categories / collection / sale / content pages.** Richer fallback
  descriptions with the "men's unstitched khaddar suit", "Kamalia khaddar",
  "winter khaddar & cotton khaddi" keywords; content pages
  (`about-us`, `faq`, policies) fall back to their own opening text when no
  meta description is set. Empty pages stay `noindex`.
- **Sitemap.** `/shipping-policy` is excluded: `next.config.ts` 308-redirects
  it to `/return-policy` (verified live), and a sitemap must never list a URL
  that redirects. The list of redirected slugs lives in `src/app/sitemap.ts`
  — keep it in sync with the redirects in `next.config.ts`.
- **Organization schema.** `sameAs` is omitted until social links exist in
  the admin; it used to render as an empty array.
- **GA4 (ready, not live).** `src/components/GoogleAnalytics.tsx` renders
  the gtag snippet only when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is a valid
  `G-…` ID, and only in production (like the Meta Pixel, ID
  `2206079690114636`, which was not touched). No ID was invented — see below.

## Still to do — accounts & admin (no code needed)

### 1. GA4 Measurement ID (blocks analytics)
A separate task is creating/checking GA4 in the owner's Google account. When
it returns an ID:
1. Vercel → project `khaddarvirsa` → Settings → Environment Variables →
   add `NEXT_PUBLIC_GA_MEASUREMENT_ID` = `G-…` (exact ID only, never guess
   one), scope **Production**.
2. **Redeploy** (Deployments → ⋯ → Redeploy). `NEXT_PUBLIC_*` values are
   inlined at build time, so the variable alone changes nothing.
3. Verify: view source on the live homepage and look for
   `googletagmanager.com/gtag/js?id=G-…`; GA4 Realtime should show the visit.

### 2. Live Admin → Settings values (blocks the live site changing)
SEO settings live in the **live DB**, not in code — changing the seed or the
defaults above does not change the live site. In Admin → Settings, set:

| Field | Set to |
|---|---|
| Site title | `Khaddar Virsa · Premium Men's Khaddar Suits \| Kamalia` (53 chars) |
| Site description | `Premium Kamalia khaddar suits for men — unstitched winter khaddar & cotton khaddi, 7 metres, 100% cotton. Cash on Delivery across Pakistan.` (139 chars) |
| Social links | `instagram \| Instagram \| https://www.instagram.com/khaddarvirsa/` — verified live Dec 6, 2026: business profile `@khaddarvirsa`, 53 followers. This fills the Organization `sameAs` in the homepage schema. |
| WhatsApp number | **Confirm with the owner first.** Live site shows two numbers: footer/contact `+92 342 4307737` and the header WhatsApp button `wa.me/923107711737`. Old search results also use `0310-7711737` / `info@khaddarvirsa.com` with `www.khaddarvirsa.com`. Do not pick one silently — the owner must say which number is the shop's WhatsApp. |

Facebook: the brand's Facebook page was **not** verifiable from a logged-out
fetch (the profile fetch failed), so no Facebook URL is listed here. Add it
only after confirming the exact Page URL in Meta — do not guess
`facebook.com/khaddarvirsa`.

Also fix the Instagram bio link: the profile currently links to
`http://khaddarvirsa.com` (old domain). Change it to
`https://www.khaddarvirsa.store`.

### 3. Google Search Console + Bing (blocks indexing)
1. Google Search Console → add property `https://www.khaddarvirsa.store`
   (URL-prefix is enough; domain property needs DNS). Verify with the HTML
   tag or DNS method — needs the owner's signed-in Google account.
2. Sitemaps → submit `https://www.khaddarvirsa.store/sitemap.xml`
   (98 URLs: 78 products + 13 category/home + 7 policy pages).
3. Request indexing on the homepage and a few best sellers (KK-626, KK-652,
   KK-665), then re-check `site:khaddarvirsa.store` after a few days.
   A brand-new domain (registered Nov 23, 2026) takes days–weeks to appear.
4. Bing Webmaster Tools → import from Google Search Console (as was done for
   LittleLove) and submit the same sitemap, so DuckDuckGo/Yahoo pick it up too.

## What was deliberately NOT changed
- No prices, stock, product titles, orders, checkout, admin auth or payment code.
- Meta Pixel ID `2206079690114636` untouched.
- No GA4 ID invented; no secrets or `.env` files committed.
- Vercel dashboard metadata (which wrongly says framework "vite") cannot be
  fixed from code — the live site is Next.js (`X-Powered-By: Next.js`).

## SEO/AEO/GEO pack — Dec 19, 2026 (branch `seo-aeo-geo-dec19`)

Goal: Google ranking + AI answer engines (ChatGPT, Gemini, Perplexity,
Claude) suggesting the brand. No fake reviews/claims, no spam links —
entity clarity, crawl access, structured data and real content.

Code changes:
- `robots.txt`: AI crawlers allowed explicitly (GPTBot, OAI-SearchBot,
  ChatGPT-User, Google-Extended, PerplexityBot/User, ClaudeBot/User,
  anthropic-ai, Applebot-Extended, Meta-ExternalAgent, CCBot) with the
  same private-path disallows as everyone else.
- `/llms.txt`: plain-text brand brief for AI assistants — verified facts,
  contact details from Admin settings, guide links, and a disambiguation
  note vs similarly named Kamalia shops. No prices quoted (they change).
- Content hub `/guides` + 4 guides (complete guide to khaddar fabric,
  styling khaddar in winter, choosing a winter outfit, khaddar vs linen)
  with Article + FAQPage + Breadcrumb schema, sitemap entries and a
  footer link. Drafted Dec 7, quality-checked before publishing.
- Homepage: visible Q&A section mirrored in FAQPage schema; Organization
  schema gained description, slogan, areaServed, knowsAbout, contactPoint.
- `/faq` emits FAQPage schema when the Admin body parses as Q&A.
- ItemList schema on `/collection` and product-category pages.
- Product Offer gained `shippingDetails` from live Admin settings.
- Product feed (`/feed/meta.xml`) enriched for Google Merchant Center
  free listings: mpn, gender, age_group, material, shipping (PK).
- IndexNow key file in `public/` — after deploy, submit key URLs to
  `https://api.indexnow.org/indexnow` (Bing/Yandex instant indexing).

Platform checklist (accounts, not code):
- Google Search Console: sitemap resubmit after deploy (guides added),
  request indexing for `/guides` + guide pages, monitor Pages report.
- Bing Webmaster: sitemap + URL submission; IndexNow ping after deploy.
- Google Business Profile: video verification still required (shop visit).
- Bing Places: mailed PIN still required to publish.
- Google Merchant Center: create/claim, add `/feed/meta.xml` as the
  product feed for free Shopping listings (feeds Gemini shopping answers).
- Instagram bio: change old `khaddarvirsa.com` link to
  `https://www.khaddarvirsa.store`; confirm the official Facebook Page
  URL and add it to Admin → Settings social links (fills `sameAs`).
- Sale hygiene: rename "11.11 Sale" to "Winter Sale" and keep the 2SUIT
  code dates current — stale sale naming hurts trust signals.
