// SkillTek's own free tools: they run in the visitor's browser, nothing is uploaded to SkillTek.
export type ToolCategory = "pdf" | "image" | "student";

export type FreeTool = {
  slug: string;
  name: string;
  short: string;
  description: string;
  category: ToolCategory;
  icon: ToolIcon;
  badge?: "New" | "Popular" | "AI";
};

export type ToolIcon =
  | "merge"
  | "split"
  | "compress"
  | "rotate"
  | "organize"
  | "imgToPdf"
  | "pdfToImg"
  | "numbers"
  | "watermark"
  | "eraser"
  | "image"
  | "convert"
  | "qr"
  | "keyboard"
  | "text"
  | "lock"
  | "percent"
  | "cake"
  | "speaker";

export const CATEGORIES: { id: ToolCategory; name: string; blurb: string }[] = [
  { id: "pdf", name: "PDF Tools", blurb: "Merge, split, compress and edit PDFs" },
  { id: "image", name: "Image Tools", blurb: "Remove backgrounds, compress, convert, QR" },
  { id: "student", name: "Student & Writing", blurb: "Typing test, calculators and more" },
];

export const FREE_TOOLS: FreeTool[] = [
  // PDF
  { slug: "merge-pdf", name: "Merge PDF", category: "pdf", icon: "merge", badge: "Popular", short: "Combine several PDFs into one, in the order you want.", description: "Merge PDF files into one document. Drag to reorder, then download — free and private, right in your browser." },
  { slug: "split-pdf", name: "Split PDF", category: "pdf", icon: "split", short: "Extract pages or split a PDF into separate files.", description: "Split a PDF by page ranges, extract the pages you pick, or save every page as its own PDF." },
  { slug: "compress-pdf", name: "Compress PDF", category: "pdf", icon: "compress", badge: "Popular", short: "Make big scanned PDFs smaller for email and uploads.", description: "Reduce PDF file size for email, WhatsApp and online forms. Best for scanned documents and photos." },
  { slug: "rotate-pdf", name: "Rotate PDF", category: "pdf", icon: "rotate", short: "Turn sideways or upside-down pages the right way.", description: "Rotate one page or all pages of a PDF by 90°, 180° or 270° and save it." },
  { slug: "organize-pdf", name: "Organize PDF", category: "pdf", icon: "organize", short: "Reorder or delete pages of a PDF.", description: "Rearrange pages, delete the ones you don't need and download the new PDF." },
  { slug: "image-to-pdf", name: "JPG / PNG to PDF", category: "pdf", icon: "imgToPdf", badge: "Popular", short: "Turn photos and scans into one PDF file.", description: "Convert JPG, PNG and WebP images to PDF — choose page size, orientation and margins. Great for assignments and documents." },
  { slug: "pdf-to-jpg", name: "PDF to JPG", category: "pdf", icon: "pdfToImg", short: "Save every PDF page as a sharp JPG image.", description: "Convert each page of a PDF to a high-quality JPG image, downloaded together in a ZIP." },
  { slug: "add-page-numbers", name: "Add Page Numbers", category: "pdf", icon: "numbers", short: "Number the pages of a PDF in a few clicks.", description: "Add page numbers to a PDF — choose position, style (1 or Page 1 of N) and the starting number." },
  { slug: "watermark-pdf", name: "Watermark PDF", category: "pdf", icon: "watermark", short: "Stamp text like CONFIDENTIAL or your name on pages.", description: "Add a text watermark to every page of a PDF with your own text, size, colour and transparency." },

  // Images
  { slug: "background-remover", name: "Background Remover", category: "image", icon: "eraser", badge: "AI", short: "Remove the background from a photo with AI — free.", description: "Remove the background from portraits and profile photos with AI, then keep it transparent or make it white or blue for passport and CNIC photos." },
  { slug: "image-compressor", name: "Image Compressor", category: "image", icon: "image", short: "Make photos smaller for forms, WhatsApp and websites.", description: "Compress and resize JPG, PNG and WebP images in your browser. Perfect for admission forms and web uploads." },
  { slug: "image-converter", name: "Image Converter", category: "image", icon: "convert", short: "Convert images between JPG, PNG and WebP.", description: "Convert many images at once between JPG, PNG and WebP and download them together." },
  { slug: "qr-code-generator", name: "QR Code Generator", category: "image", icon: "qr", badge: "New", short: "Make QR codes for links, WhatsApp, Wi-Fi and text.", description: "Create QR codes for a website, WhatsApp chat, Wi-Fi network, phone number or any text, in your colours. Download as PNG or SVG." },

  // Students & writing
  { slug: "typing-test", name: "Typing Speed Test", category: "student", icon: "keyboard", badge: "Popular", short: "Check your typing speed (WPM) and accuracy.", description: "Test your English typing speed in words per minute with live accuracy. Great practice for computer students and job tests." },
  { slug: "percentage-calculator", name: "Marks & Percentage", category: "student", icon: "percent", short: "Find your exam percentage and grade.", description: "Calculate exam percentage and grade from obtained and total marks, plus everyday percentage and discount calculations." },
  { slug: "age-calculator", name: "Age Calculator", category: "student", icon: "cake", short: "Exact age in years, months and days for forms.", description: "Find your exact age in years, months and days on any date — handy for admission and job forms — plus your next birthday." },
  { slug: "word-counter", name: "Word Counter", category: "student", icon: "text", short: "Count words and change UPPER / lower / Title case.", description: "Count words, characters, sentences and reading time, and convert text to uppercase, lowercase, title or sentence case." },
  { slug: "text-to-speech", name: "Text to Speech", category: "student", icon: "speaker", badge: "New", short: "Hear any text read aloud in English or Urdu.", description: "Paste text and listen to it read aloud with your device's voices — English, Urdu and more. Change speed and pitch." },
  { slug: "password-generator", name: "Password Generator", category: "student", icon: "lock", short: "Create strong, random passwords.", description: "Generate strong random passwords with letters, numbers and symbols, made securely in your browser." },
];

export const findTool = (slug: string) => FREE_TOOLS.find((t) => t.slug === slug);
export const toolsIn = (c: ToolCategory) => FREE_TOOLS.filter((t) => t.category === c);
