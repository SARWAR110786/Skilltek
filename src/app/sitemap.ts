import type { MetadataRoute } from "next";

const BASE = "https://theskilltek.com";

// Most important pages first; Google uses priority as a hint for sitelinks.
const PAGES: [string, number][] = [
  ["", 1],
  ["/courses", 0.9],
  ["/admissions", 0.9],
  ["/ai-tools", 0.8],
  ["/testimonials", 0.8],
  ["/free-tools", 0.8],
  ["/free-tools/typing-test", 0.6],
  ["/free-tools/image-compressor", 0.6],
  ["/free-tools/image-to-pdf", 0.6],
  ["/free-tools/word-counter", 0.6],
  ["/free-tools/password-generator", 0.6],
  ["/free-tools/percentage-calculator", 0.6],
  ["/services", 0.8],
  ["/about", 0.7],
  ["/verify", 0.6],
  ["/download", 0.5],
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return PAGES.map(([path, priority]) => ({
    url: `${BASE}${path}`,
    lastModified,
    changeFrequency: "weekly",
    priority,
  }));
}
