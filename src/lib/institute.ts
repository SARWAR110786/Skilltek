/**
 * Everything that makes this LMS belong to one institute: name and contact details. Colours are in globals.css.
 * The design reads it from here, so another institute needs a new entry, not new pages.
 */
export const INSTITUTE = {
  name: "SkillTek Institute",
  short: "SkillTek",
  tagline: ["Learn today,", "lead tomorrow"],
  about: "IT and AI courses taught by people who do this work every day.",
  phone: "0312 2098894",
  whatsapp: "https://wa.me/923122098894",
  email: "theskilltek@gmail.com",
  address: "Near Dargah Shah Mubeen, beside Dr Luchman Clinic, Doctor Street, Thatta",
} as const;

/** The company site. */
export const MAIN_SITE_URL = process.env.NEXT_PUBLIC_MAIN_SITE_URL ?? "https://mediasolution.theskilltek.com";

/** SkillTek's product for other institutes. It has its own website, portal and database. */
export const ACADEMY_DOST_URL = "https://academydost.theskilltek.com";
