import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["@libsql/client", "libsql"],
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } }, // product image uploads; Vercel caps bodies at 4.5 MB
  // Admin uploads live in the linked Blob store in production, and the hero slider runs them through the
  // image optimiser, which fetches only hosts named here. The catalogue photos live on the reference
  // image host (see REFERENCE_IMAGE_BASE in lib/catalog.ts); allow-listing it lets future next/image
  // use serve them resized/WebP instead of full-size originals.
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com' },
      { protocol: 'https', hostname: 'kamaliakhaddar.pk' },
    ],
  },
  async redirects() {
    return [
      {
        source: '/shipping-policy',
        destination: '/return-policy',
        permanent: true,
      },
      {
        // The price-named winter collections were folded into one; keep their old links and search results working.
        source: '/product-category/winter-collection-:price(1850|2800|3000)',
        destination: '/product-category/winter-collection',
        permanent: true,
      },
      {
        // Bundle categories live under /main-category/ and /product-category/; the bare slugs
        // 404'd (verified live Dec 7, 2026) if linked from a promo, ad or bookmark.
        source: '/pack-of-2-sale',
        destination: '/main-category/pack-of-2-sale',
        permanent: true,
      },
      {
        source: '/bundle-deals',
        destination: '/product-category/bundle-deals',
        permanent: true,
      },
      {
        source: '/2-suits-bundle',
        destination: '/product-category/2-suits-bundle',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // Admin pages must never be served stale: a first load once briefly showed a
        // long-deleted "Summer Khaddar" section (live DB has no Summer categories —
        // summer URLs 404, sitemap has none) that vanished on reload. no-store also
        // keeps these pages out of the browser's back-forward cache, so a restored
        // tab can never show an old render of the catalogue.
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
          { key: "Pragma", value: "no-cache" },
        ],
      },
      { source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "X-DNS-Prefetch-Control", value: "on" },
      // Preconnect to the catalogue image host: every product photo comes from there, so the
      // DNS+TLS round trips otherwise sit on the critical path for LCP.
      { key: "Link", value: "<https://kamaliakhaddar.pk>; rel=preconnect" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      // Partial CSP: blocks clickjacking, <base> hijacking, plugins and off-site form posts without touching scripts (Clerk, inline Next.js data).
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests" },
    ] }];
  },
};

export default nextConfig;
