import type { Metadata, Viewport } from "next";
import { DM_Sans, DM_Serif_Display, Noto_Nastaliq_Urdu } from "next/font/google";
import "./globals.css";
import { getSettings, siteUrl } from "@/lib/settings";
import { DEFAULT_SEO_DESCRIPTION, DEFAULT_SEO_TITLE } from "@/lib/seo";
import { getLang } from "@/lib/lang";
import { LangProvider } from "@/components/i18n/LangProvider";
import MetaPixel from "@/components/MetaPixel";
import GoogleAnalytics from "@/components/GoogleAnalytics";

const sans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-dm-sans" });
const serif = DM_Serif_Display({ subsets: ["latin"], weight: "400", variable: "--font-dm-serif" });
// Only downloaded by browsers when Urdu text is on the page (preload off).
const urdu = Noto_Nastaliq_Urdu({ subsets: ["arabic"], weight: ["400", "600"], variable: "--font-urdu", preload: false });

export const dynamic = "force-dynamic"; // catalogue, prices and settings are edited live from the admin panel

export async function generateMetadata(): Promise<Metadata> {
  const s = (await getSettings());
  // The DB values win when set; the shared constants are the fallback when an
  // admin has left the homepage SEO fields blank (the old fallback was an
  // empty description and a bare "Khaddar Virsa" title).
  const title = s.seo_title?.trim() || DEFAULT_SEO_TITLE;
  const description = s.seo_description?.trim() || DEFAULT_SEO_DESCRIPTION;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s | ${s.store_name}` },
    description,
    icons: { icon: "/brand/favicon.svg" },
    applicationName: s.store_name,
    openGraph: { siteName: s.store_name, type: "website", locale: "en_PK", url: siteUrl(), description, images: [{ url: "/brand/og-default.jpg", width: 1200, height: 630, alt: s.store_name }] },
    twitter: { card: "summary_large_image", description },
    formatDetection: { telephone: false },
    // Meta Business domain verification — must be server-rendered in <head>, Meta's crawler ignores JS-injected tags.
    // Google Search Console + Bing Webmaster Tools verification (Dec 6, 2026) —
    // same requirement: server-rendered meta tags in <head>.
    verification: {
      google: "7qp87WsiH0TB4lASO0lwatUEQ0WZSshHM3V-E9cq6es",
      other: {
        "facebook-domain-verification": "h8khx711hdw2eccfq46j965gijuftz",
        "msvalidate.01": "CA124661E1BCB4A2C199212561A77B24",
      },
    },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#352218" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={lang === "ur" ? "rtl" : "ltr"} className={`${sans.variable} ${serif.variable} ${urdu.variable}`}>
      <body className="antialiased">
        <LangProvider lang={lang}>{children}</LangProvider>
        {/* Production only: dev and preview visits must never land in the ad account's or analytics data. */}
        {process.env.VERCEL_ENV === "production" && <MetaPixel />}
        {/* GA4 renders nothing until NEXT_PUBLIC_GA_MEASUREMENT_ID is set in Vercel (see docs/seo.md). */}
        {process.env.VERCEL_ENV === "production" && <GoogleAnalytics />}
      </body>
    </html>
  );
}
