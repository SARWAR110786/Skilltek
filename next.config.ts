import type { NextConfig } from "next";

// What this site may load, and from where. Anything else that gets injected into a page is refused by the browser.
const contentPolicy = [
  "default-src 'self'",
  // jsDelivr serves the PDF, QR and photo libraries of the free tools. Next.js needs its own inline start-up scripts.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net blob:${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob: https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co",
  "worker-src 'self' blob: https://cdn.jsdelivr.net",
  "frame-src 'self' blob: https://www.youtube-nocookie.com https://www.youtube.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "manifest-src 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentPolicy },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // Block the site from being embedded in other sites (clickjacking); same-site frames are fine.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()",
  },
  // Browsers only honour this over HTTPS (Vercel always serves HTTPS).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Images are small static files; serve them as-is (the on-server image
  // optimizer is not available on Hostinger shared hosting).
  images: { unoptimized: true },
  experimental: {
    // Shared hosting (Hostinger) limits child processes: build in one process.
    webpackBuildWorker: false,
    cpus: 1,
    serverActions: {
      // Uploads are validated (6 MB) in src/lib/uploads.ts. Accept larger bodies
      // so an oversized upload gets a friendly error instead of a crash page.
      bodySizeLimit: "25mb",
    },
  },
  // Business services moved to the company site.
  async redirects() {
    return [{ source: "/services", destination: process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://mediasolution.theskilltek.com", permanent: false }];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages with personal data are never kept by browsers or proxies, and never listed by search engines.
      ...["/admin", "/teacher", "/student", "/login"].flatMap((p) => [p, `${p}/:path*`]).map((source) => ({ source, headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] })),
    ];
  },
};

export default nextConfig;
