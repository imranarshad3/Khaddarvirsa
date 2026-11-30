import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["@libsql/client", "libsql"],
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } }, // product image uploads; Vercel caps bodies at 4.5 MB
  // Admin uploads live in the linked Blob store in production, and the hero slider runs them through the
  // image optimiser, which fetches only hosts named here.
  images: { remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }] },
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
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "X-DNS-Prefetch-Control", value: "on" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      // Partial CSP: blocks clickjacking, <base> hijacking, plugins and off-site form posts without touching scripts (Clerk, inline Next.js data).
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests" },
    ] }];
  },
};

export default nextConfig;
