import type { MetadataRoute } from "next";
import { FREE_TOOLS } from "@/lib/free-tools";

const BASE = "https://theskilltek.com";

// Most important pages first; Google uses priority as a hint for sitelinks.
const PAGES: [string, number][] = [
  ["", 1],
  ["/courses", 0.9],
  ["/admissions", 0.9],
  ["/ai-tools", 0.8],
  ["/testimonials", 0.8],
  ["/free-tools", 0.8],
  ...FREE_TOOLS.map((t): [string, number] => [`/free-tools/${t.slug}`, 0.6]),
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
