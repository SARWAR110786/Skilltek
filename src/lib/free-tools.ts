// SkillTek's own free tools: they run in the visitor's browser, nothing is uploaded.
export type FreeTool = {
  slug: string;
  name: string;
  short: string;
  description: string;
  icon: "keyboard" | "image" | "pdf" | "text" | "lock" | "percent";
  tag: string;
};

export const FREE_TOOLS: FreeTool[] = [
  {
    slug: "typing-test",
    name: "Typing Speed Test",
    short: "Check your typing speed (WPM) and accuracy in 60 seconds.",
    description: "Test your English typing speed in words per minute with live accuracy. Great practice for computer students and job tests.",
    icon: "keyboard",
    tag: "Students",
  },
  {
    slug: "image-compressor",
    name: "Image Compressor & Resizer",
    short: "Make photos smaller for forms, WhatsApp and websites.",
    description: "Compress and resize JPG, PNG and WebP images in your browser. Perfect for admission forms, CNIC photos and web uploads.",
    icon: "image",
    tag: "Images",
  },
  {
    slug: "image-to-pdf",
    name: "Images to PDF",
    short: "Turn photos of documents into one PDF file.",
    description: "Combine photos or scans into a single A4 PDF — for assignments, documents and applications. Works offline in your browser.",
    icon: "pdf",
    tag: "Documents",
  },
  {
    slug: "word-counter",
    name: "Word Counter & Case Converter",
    short: "Count words and characters, change UPPER / lower / Title case.",
    description: "Count words, characters, sentences and reading time, and convert text to uppercase, lowercase, title or sentence case.",
    icon: "text",
    tag: "Writing",
  },
  {
    slug: "password-generator",
    name: "Strong Password Generator",
    short: "Create strong, random passwords you can trust.",
    description: "Generate strong random passwords with letters, numbers and symbols, made securely in your browser.",
    icon: "lock",
    tag: "Security",
  },
  {
    slug: "percentage-calculator",
    name: "Marks & Percentage Calculator",
    short: "Find your exam percentage and grade, or any percentage.",
    description: "Calculate exam percentage and grade from obtained and total marks, plus everyday percentage and discount calculations.",
    icon: "percent",
    tag: "Students",
  },
];

export const findTool = (slug: string) => FREE_TOOLS.find((t) => t.slug === slug);
