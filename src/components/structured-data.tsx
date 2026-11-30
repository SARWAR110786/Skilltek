import { SOCIAL_LINKS } from "@/components/social-links";

const SITE = "https://theskilltek.com";

const NAV_PAGES = [
  { name: "Programs", path: "/courses", description: "IT & AI courses in Thatta" },
  { name: "Admissions", path: "/admissions", description: "Apply online for admission" },
  { name: "AI Tools", path: "/ai-tools", description: "Directory of the best AI tools" },
  { name: "Success Stories", path: "/testimonials", description: "Student video reviews" },
  { name: "Our Free Tools", path: "/free-tools", description: "Free typing test, image and PDF tools" },
  { name: "Services", path: "/services", description: "Websites, marketing & AI automation" },
  { name: "About Us", path: "/about", description: "About SkillTek Institute & Media Solutions" },
  { name: "Verify Status", path: "/verify", description: "Verify a student or certificate" },
];

/**
 * Tells Google who SkillTek is (name, logo, contact, social profiles) so the
 * site, Facebook and Instagram are understood as one organisation.
 */
export function StructuredData() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": `${SITE}/#organization`,
        name: "SkillTek Institute & Media Solutions",
        alternateName: ["SkillTek", "The SkillTek", "theskilltek"],
        url: SITE,
        logo: `${SITE}/icons/icon-512.png`,
        image: `${SITE}/og-image.jpg`,
        description:
          "IT & AI courses in Thatta, plus websites, digital marketing and AI automation for businesses.",
        email: "theskilltek@gmail.com",
        telephone: "+92-312-2098894",
        address: {
          "@type": "PostalAddress",
          streetAddress: "Near Dargah Shah Mubeen, Beside Dr Luchman Clinic, Doctor Street",
          addressLocality: "Thatta",
          addressRegion: "Sindh",
          addressCountry: "PK",
        },
        sameAs: SOCIAL_LINKS.map((s) => s.href),
      },
      {
        "@type": "WebSite",
        "@id": `${SITE}/#website`,
        url: SITE,
        name: "SkillTek",
        alternateName: ["SkillTek Institute", "The SkillTek", "theskilltek.com"],
        publisher: { "@id": `${SITE}/#organization` },
      },
      // Main sections, to help Google pick sitelinks under the search result.
      {
        "@type": "ItemList",
        "@id": `${SITE}/#navigation`,
        name: "SkillTek main pages",
        itemListElement: NAV_PAGES.map((p, i) => ({
          "@type": "SiteNavigationElement",
          position: i + 1,
          name: p.name,
          description: p.description,
          url: `${SITE}${p.path}`,
        })),
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      // JSON-LD must be raw JSON; the data above is static and trusted.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
