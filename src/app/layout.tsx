import { Suspense } from "react";
import { ProblemBanner } from "@/components/problem-banner";
import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import "@fontsource-variable/source-sans-3/wght.css";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://theskilltek.com";
const SITE_TITLE = "SkillTek Institute | IT and AI Courses in Thatta";
const SITE_DESCRIPTION =
  "SkillTek Institute teaches computer, IT and AI courses in Thatta, Sindh. Apply for admission online, check a certificate, use free student tools and sign in to the student portal.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  // Link previews on WhatsApp, Facebook, LinkedIn, X and others.
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "TheSkillTek.com",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_PK",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "SkillTek Institute: learn IT and AI skills under one umbrella",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/og-image.jpg"],
  },
  keywords: ["SkillTek", "TheSkillTek", "SkillTek Institute", "computer courses in Thatta", "IT courses in Thatta", "AI courses in Sindh", "Certificate in Information Technology", "CIT course", "computer institute Thatta", "IT institute Sindh", "student portal"],
  applicationName: "SkillTek",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "SkillTek",
    statusBarStyle: "default",
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const instant = false;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <ProblemBanner />
        </Suspense>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
