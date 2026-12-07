# Meta (Facebook/Instagram) Ads Setup — Next.js Store

Ye document do cheezein cover karta hai:

1. **Part A** — React/Next.js website par Meta ads chalane ke liye kya kya chahiye hota hai aur kaise link karte hain (general guide).
2. **Part B** — Khaddar Virsa ki linking mein kya masla aaya aur kaise solve hua (is project ka record).

Aakhri update: 7 December 2026. Production: `https://www.khaddarvirsa.store`

---

# Part A — Next.js site par Meta ads chalane ke liye kya chahiye

Log aksar samajhte hain ke "pixel laga diya, kaam ho gaya". Haqeeqat mein **chaar alag cheezein** chahiye hoti hain, aur har ek ka alag kaam hai:

| # | Cheez | Ye kya karti hai | Iske baghair kya hota hai |
|---|---|---|---|
| 1 | **Business Portfolio + Ad Account** | Ownership aur billing | Token generate nahi hota, ads nahi chalti |
| 2 | **Domain Verification** | Meta ko sabit karta hai ke domain aapka hai | iOS users ki conversions nahi ginin jatin |
| 3 | **Pixel + Standard Events** | Browser se user ke actions bhejta hai | Meta ko pata hi nahi chalta kaun kya kar raha hai |
| 4 | **Conversions API (CAPI)** | Server se wohi events bhejta hai | 20–40% conversions ad blocker/iOS ki wajah se gum ho jati hain |
| 5 | **Catalog + Feed** | Products Meta ko deta hai | Dynamic/Advantage+ catalog ads nahi chal sakte |

Neeche har ek ka tareeqa hai.

---

## 1. Business Portfolio aur Ad Account

Sab se pehle **ye theek karein**, warna aage har step par phansenge (humare saath yahi hua — Part B dekhein).

- **Business Portfolio** (`business.facebook.com/settings`) — ye asset ka maalik hota hai: pixel, catalog, domain, page, ad account sab iske neeche aate hain.
- **Ad Account** — paise yahan se kat'te hain. Ye portfolio ke **andar** hona chahiye, personal account ke taur par nahi.

> ⚠️ **Sab se bara gotcha:** agar pixel kisi **personal** ad account ke neeche hai (portfolio se bahar), to aap **Conversions API ka access token generate nahi kar sakte**. Meta "Missing prerequisite — You must be an admin or developer for this business portfolio" dikhata hai.
>
> Ilaaj: Business Settings → Ad accounts → Add → **"Add an existing ad account"** → ad account ID daalein → claim karein. Pixel khud-ba-khud portfolio mein aa jata hai.
>
> **Ye irreversible hai.** Ek baar claim ho gaya to wo ad account kabhi wapas personal nahi ho sakta.

**Check karne ka tareeqa:** Business Settings → Data sources → Datasets. Agar aapka pixel is list mein hai, theek hai. Agar nahi, to ownership ka masla hai.

---

## 2. Domain Verification

Meta ko ye sabit karna hota hai ke `yourdomain.com` aapka hai. Teen tareeqe hain; Next.js mein **meta tag** sab se aasaan hai.

Business Settings → Brand safety → **Domains** → Add domain → meta-tag wala option → code copy karein.

Next.js App Router mein `app/layout.tsx` ke andar:

```ts
export const metadata: Metadata = {
  // Meta ka crawler JavaScript nahi chalata — tag server-rendered <head> mein hona ZAROORI hai
  verification: { other: { 'facebook-domain-verification': 'YOUR_CODE_HERE' } },
};
```

Deploy karein, phir Meta par **Verify** dabayein.

> ❌ **Ye na karein:** tag ko `useEffect` ya kisi client component se inject karna. Meta ka crawler JS render nahi karta, verification hamesha fail hogi.

Verification ke baad **Aggregated Event Measurement (AEM)** configure karna hota hai — domain ke liye 8 priority events, jismein **Purchase #1** par ho. Ye iOS 14.5+ users ke liye zaroori hai.

---

## 3. Meta Pixel (browser side)

### 3a. Base pixel

`app/layout.tsx` mein `next/script` ke zariye, `strategy="afterInteractive"`:

```tsx
<Script id="meta-pixel" strategy="afterInteractive">{`
  !function(f,b,e,v,n,t,s){...}(window,document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init','${PIXEL_ID}'); fbq('track','PageView');
`}</Script>
```

### 3b. Route change par PageView — Next.js ka khaas masla

Next.js client-side navigate karta hai, page reload nahi hota. Matlab base snippet sirf **pehla** page count karega. Har route change par manually PageView bhejna parta hai:

```tsx
const path = usePathname();
const mounted = useRef(false);
useEffect(() => {
  if (!mounted.current) { mounted.current = true; return; } // landing PageView snippet pehle hi bhej chuka
  track('PageView');
}, [path]);
```

### 3c. Standard events

E-commerce ke liye ye chaar minimum hain:

| Event | Kahan se | Data |
|---|---|---|
| `ViewContent` | Product page | `content_ids`, `content_name`, `value`, `currency` |
| `AddToCart` | Cart mein add hone par | `content_ids`, `value`, `currency` |
| `InitiateCheckout` | Checkout form khulne par | `content_ids`, `num_items`, `value` |
| `Purchase` | Order place hone par | `content_ids`, `num_items`, `value`, **`eventID`** |

> 💡 `Purchase` par **`eventID` zaroor dein** (order number best hai). CAPI wohi id bhejegi, aur Meta dono ko ek hi event ginega. Warna har sale **do** baar count hogi.

**Server component se event bhejna?** Server component mein `useEffect` nahi chal sakta. Ek chhota client component banayein jo mount par ek baar fire kare:

```tsx
export function PixelEvent({ event, data, eventId }) {
  const fired = useRef(false);
  useEffect(() => { if (fired.current) return; fired.current = true; track(event, data, eventId); });
  return null;
}
```

---

## 4. Conversions API (server side)

Browser pixel akela kaafi nahi: ad blockers, iOS ITP aur Safari ki wajah se **20–40% events gum** ho jate hain. CAPI wohi events server se bhejti hai, jahan koi blocker nahi.

### Token kahan se milta hai

Events Manager → apna dataset → **Settings** → Conversions API → **Generate access token**.

> ⚠️ **Yahan ek trap hai.** Meta do options deta hai:
> - **"Set up with Dataset Quality API [Recommended]"** → ye **read-only** token deta hai (`read_ads_dataset_quality` scope). Isse events **nahi** bhej sakte. API `(#200) Missing Permission` deti hai.
> - **"Set up without Dataset Quality API"** → ye **sahi** token hai. **Yehi chunein.**

### Code ka dhancha

```ts
POST https://graph.facebook.com/v21.0/<PIXEL_ID>/events?access_token=<TOKEN>
{
  "data": [{
    "event_name": "Purchase",
    "event_time": <unix seconds>,
    "event_id": "<same id as browser>",   // deduplication ki jaan
    "action_source": "website",
    "user_data": { "ph": "<sha256>", "em": "<sha256>", "ct": "<sha256>",
                   "client_ip_address": "...", "client_user_agent": "...",
                   "fbp": "<_fbp cookie>", "fbc": "<_fbc cookie>" },
    "custom_data": { "currency": "PKR", "value": 4500, "content_ids": ["78"] }
  }],
  "test_event_code": "TESTxxxxx"   // SIRF testing mein
}
```

**Lazmi baatein:**
- Har identifier (phone, email, city) **SHA-256 hashed** ho — trim aur lowercase karne ke baad.
- Pakistani number ko E.164 banayein: `03001234567` → `923001234567` (plus ke baghair).
- `_fbp` aur `_fbc` cookies zaroor bhejein — inse match quality kaafi behtar hoti hai.
- `test_event_code` **sirf** testing ke liye. Production mein set hua to events **Test Events tab mein chale jate hain aur real reporting mein count hi nahi hote.**

### Next.js mein kahan se bhejein

Server Action ya Route Handler se, **`after()`** ke andar — taake Meta ki slow call user ke response ko na roke:

```ts
import { after } from 'next/server';

const ctx = await capiContext();        // headers()/cookies() PEHLE parh lein
after(() => capiPurchase(number, ctx)); // response jane ke baad chalega
```

> ⚠️ **`after()` ke andar `headers()` ya `cookies()` call na karein** — wahan request context khatam ho chuka hota hai. IP, user-agent, cookies pehle hi nikal kar variable mein rakh lein.

> ⚠️ CAPI ka fail hona kabhi order fail na kare. Error ko **log** karein, `throw` na karein.

---

## 5. Product Catalog + Feed

Dynamic / Advantage+ catalog ads ke liye Meta ko products ki list chahiye.

1. Commerce Manager → **Create catalog** → E-commerce.
2. Data Sources → **Data feed** → Scheduled feed → apne feed ka URL dein.
3. Catalog ko **pixel se connect** karein (Events ↔ Catalog). Ye step log bhool jate hain — iske baghair catalog ads retarget nahi kar sakte.

Next.js mein feed ek route handler hota hai, RSS 2.0 + Google ke `g:` fields (Meta inhein parhta hai):

```ts
// app/feed/meta.xml/route.ts
export const dynamic = 'force-dynamic'; // prices/stock live edit hote hain
```

> 🔴 **Sab se aham rule:** feed ka `<g:id>` aur pixel ka `content_ids` **bilkul same** hone chahiyein. Agar pixel `"78"` bhejta hai aur feed `"PROD-78"` to Meta kisi product ko match nahi karega — catalog ads bekaar ho jayenge.
>
> Isi liye dono ko ek hi helper se nikalein:
> ```ts
> export const contentId = (id: number) => String(id);
> ```

Catalog settings mein **default language** aur **country** bhi set karein (hamare case mein English + Pakistan).

---

## 6. Cash on Delivery wali site ke liye khaas baat

COD mein **order ≠ paisa**. Parcels wapas aate hain (return-to-origin). Agar aap `Purchase` par optimize karenge, Meta aise logon ko dhoondhna seekh jayega jo order karte hain lekin parcel letay nahi.

Hal: jab order **delivered** ho tab ek custom event bhejein, aur campaign usi par optimize karein:

```ts
sendCapiEvent('DeliveredOrder', {
  eventId: `${number}-delivered`,
  actionSource: 'system_generated',   // koi browser nahi, admin panel se trigger hua
  user: order, custom: orderContents(order),
});
```

Phir Events Manager → Custom Conversions mein is event ka ek custom conversion bana lein.

> ⏳ Meta custom event ko conversion picker mein **tabhi** dikhata hai jab wo kam az kam ek baar receive kar le — aur us ke baad bhi kuch ghanton ki delay hoti hai. Ghabrayein nahi, code theek hai.

---

# Part B — Humare project mein kya masla aaya aur kaise hal hua

## Timeline

| # | Masla | Wajah | Hal |
|---|---|---|---|
| 1 | Product pages par production 500 error | `PIXEL_ID` ek `'use client'` file se export ho raha tha. Next.js aise exports ko client reference bana deta hai, jo server component mein crash karta hai. | Constants ko alag neutral file `src/lib/pixel.ts` mein nikal diya (na `'use client'`, na `server-only`). |
| 2 | Build pass, lekin live page toota | Shop pages `force-dynamic` hain — `next build` inhein render hi nahi karta, isliye build error pakar hi nahi sakta. | Push se pehle `VERCEL_ENV=production npx next dev` chala kar asli HTTP request se page check karna lazmi. |
| 3 | `.env.local` source nahi ho raha tha | Token do dafa paste hua tha; line 34 par bina `KEY=` ke bare token tha, bash usay command samajh kar chalane ki koshish kar raha tha. | Stray line delete, phir `bash -n .env.local` se verify. |
| 4 | CAPI token reject — `(#200) Missing Permission` | Pehla token **"Set up with Dataset Quality API [Recommended]"** se bana tha, jo **read-only** (`read_ads_dataset_quality`) hota hai. | Dobara **"Set up without Dataset Quality API"** se token generate kiya. |
| 5 | 🔴 **Asal root cause** — "Generate access token" button hi disabled tha | Pixel `2206079690114636` ek **personal ad account** (`2498701633819956`) ke neeche tha, jo kisi business portfolio mein nahi tha. Meta portfolio ke baghair CAPI token issue hi nahi karta. | Ad account ko **Khaddar Virsa** portfolio (`1963995204433595`) mein **claim** kiya. Pixel khud portfolio mein aa gaya aur button enable ho gaya. **(Irreversible step.)** |
| 6 | Lagta tha Vercel par purana token hai | `vercel env pull` **Secret**-type variables ki asli value return nahi karta — `[REDACTED]` jaisi 13-character placeholder deta hai. Hash compare hamesha "DIFFERENT" bolta tha. | Galat tashkhees thi. Sahi tareeqa: Vercel dashboard par dekhein, ya var ko remove kar ke dobara add karein. |
| 7 | "Payment required — ads paused" warning | Ye warning **purane** ad account `3733989786765218` ki thi (disabled, Rs 1,020.63 unpaid, payment failed) — us account ki jispe hum kaam kar rahe thay. | Naya claim kiya hua account `2498701633819956` **Active** hai, Visa laga hua hai, Rs 0 due. Ads isi par chalayein. |

## Ab kya state hai

| Cheez | Haal |
|---|---|
| Pixel `2206079690114636` ("Khaddar Virsa Web") | ✅ Live, portfolio ke andar |
| Domain `khaddarvirsa.store` | ✅ Verified |
| ViewContent / AddToCart / InitiateCheckout / Purchase | ✅ Sab Active |
| Conversions API | ✅ Chal rahi hai, token Production env var mein |
| Purchase deduplication | ✅ Events Manager mein "Browser • Server" dikhata hai |
| `META_TEST_EVENT_CODE` | ✅ Sirf **Preview** par, Production se hataya gaya |
| Catalog "Products for Khaddar Virsa" | ✅ 78 products, 0 errors, roz update, pixel se connected |
| `DeliveredOrder` custom conversion | ⏳ Event bhej diya gaya, Meta ke surface hone ka intezaar |
| Aggregated Event Measurement priorities | ⏳ Ads chalane wale banday ke zimme |

## Kaunsa ad account use karna hai

✅ **`2498701633819956`** — Active, Visa laga hua, Rs 0 outstanding. **Yehi use karein.**

❌ `3733989786765218` — Disabled, koi payment method nahi, Rs 1,020.63 unpaid. Haath na lagayein.

---

# Reference — is repo mein code kahan hai

| File | Kaam |
|---|---|
| `src/lib/pixel.ts` | `PIXEL_ID`, `CURRENCY`, `contentId()` — browser aur server dono share karte hain. **Isme na `'use client'` lagayein na `server-only`.** |
| `src/components/MetaPixel.tsx` | Base pixel snippet, route-change PageView, `track()` helper, `<PixelEvent>` component |
| `src/app/layout.tsx` | Pixel mount (`VERCEL_ENV === 'production'` par hi), domain verification meta tag |
| `src/app/(shop)/product/[alias]/page.tsx` | `ViewContent` |
| `src/components/cart/CartProvider.tsx` | `AddToCart` |
| `src/app/(shop)/checkout/CheckoutForm.tsx` | `InitiateCheckout`, browser-side `Purchase` (eventID = order number) |
| `src/lib/capi.ts` | `sendCapiEvent()`, SHA-256 hashing, `capiContext()` |
| `src/app/actions.ts` | Order place hone par `after(() => capiPurchase(...))` |
| `src/lib/orders.ts` | `capiPurchase()`, `capiDelivered()` — delivered status par fire |
| `src/app/feed/meta.xml/route.ts` | Catalog feed (`/feed/meta.xml`) |
| `src/lib/capi.test.ts` | Hashing aur payload ke unit tests |

## Environment variables

| Variable | Kahan | Note |
|---|---|---|
| `META_CAPI_TOKEN` | `.env.local` + Vercel **Production** | **Kabhi commit na karein.** Na hone par CAPI chup-chaap band rehti hai, browser pixel chalta rehta hai. |
| `META_TEST_EVENT_CODE` | Sirf **Preview**/local | 🔴 Production mein kabhi set na karein — real conversions reporting se gayab ho jayengi. |
| `META_GRAPH_API_VERSION` | Optional | Default `v21.0` |

## Testing checklist

```bash
# 1. .env.local sahi hai?
bash -n .env.local

# 2. CAPI ka live test (test_event_code ke saath, taake real reporting kharab na ho)
set -a && . ./.env.local && set +a
META_TEST_EVENT_CODE=TESTxxxxx npx tsx --conditions=react-server scripts/capi-check.mjs

# 3. Shop page ka asli render check (build se pakra nahi jata!)
VERCEL_ENV=production npx next dev
curl -sI http://localhost:3000/product/<alias>
```

Browser events check karne ke liye Events Manager → **Test events** tab khol kar site browse karein. Pixel Helper ka `eventCount` **counter nahi hai** — usse verify na karein.

> ⚠️ Order ka end-to-end test kabhi production database par na karein. `DATABASE_PATH` ko scratch file par point karein aur Turso/Resend vars blank rakhein.
