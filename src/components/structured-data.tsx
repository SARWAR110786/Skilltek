import { SOCIAL_LINKS } from "@/components/social-links";
import { INSTITUTE } from "@/lib/institute";

export const SITE = "https://theskilltek.com";

/** Prints facts for search engines. "<" is escaped so text from the portal can never close the script tag. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

// The main pages, in the order we would like to see them under the search result. Google decides.
const PAGES = [
  ["Courses", "/courses", "IT and AI courses open now"],
  ["Admission", "/admissions", "Apply online in one minute"],
  ["Student login", "/login", "Attendance, assignments, fees and results"],
  ["AI tools", "/ai-tools", "Free and paid AI tools by work"],
  ["Free tools", "/free-tools", "PDF, image and study tools"],
  ["Verify status", "/verify", "Check a student or certificate"],
  ["Student stories", "/testimonials", "Reviews from students"],
  ["About", "/about", "Our team and teaching"],
];

/** Who SkillTek is: name, place, contact and social pages. "TheSkillTek.com" is the name we ask Google to show above the address. */
export function StructuredData() {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite", "@id": `${SITE}/#website`, url: `${SITE}/`,
            name: "TheSkillTek.com",
            alternateName: ["SkillTek", "SkillTek Institute", "TheSkillTek", "theskilltek.com"],
            inLanguage: "en", publisher: { "@id": `${SITE}/#organization` },
          },
          {
            "@type": ["EducationalOrganization", "LocalBusiness"], "@id": `${SITE}/#organization`,
            name: INSTITUTE.name, alternateName: ["SkillTek", "TheSkillTek"], url: `${SITE}/`,
            logo: `${SITE}/icons/icon-512.png`, image: `${SITE}/og-image.jpg`,
            description: "Computer, IT and AI courses in Thatta, Sindh, with an online student portal.",
            email: INSTITUTE.email, telephone: "+92-312-2098894", areaServed: ["Thatta", "Makli", "Sindh"],
            address: { "@type": "PostalAddress", streetAddress: "Near Dargah Shah Mubeen, beside Dr Luchman Clinic, Doctor Street", addressLocality: "Thatta", addressRegion: "Sindh", addressCountry: "PK" },
            sameAs: SOCIAL_LINKS.map((s) => s.href),
          },
          { "@type": "ItemList", "@id": `${SITE}/#pages`, name: "Main pages", itemListElement: PAGES.map(([name, path, description], i) => ({ "@type": "SiteNavigationElement", position: i + 1, name, description, url: `${SITE}${path}` })) },
        ],
      }}
    />
  );
}

export function Breadcrumbs({ trail }: { trail: [name: string, path: string][] }) {
  return <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ...trail].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })) }} />;
}
