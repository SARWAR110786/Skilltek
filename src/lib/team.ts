/** The people behind the institute, as shown on the home and About pages. */
export type Member = {
  name: string;
  role: string;
  short?: string;
  image: string;
  responsibilities: string[];
  linkedin?: string;
  portfolio?: string;
};

export const TEAM: Member[] = [
  {
    name: "Sarfaraz Ahmed",
    role: "Chief Executive Officer",
    short: "CEO",
    image: "/founders/founder.jpg",
    responsibilities: [
      "Leads the institute",
      "Strategic planning & growth",
      "Business development",
      "Partnerships & collaborations",
      "Checks quality and results",
    ],
    linkedin: "https://www.linkedin.com/in/sarfarazahmed07/",
    portfolio: "https://sarfarazahmed.theskilltek.com/",
  },
  {
    name: "Sarwar Ali",
    role: "Chief Technology Officer",
    short: "CTO",
    image: "/founders/Co-Founder.jpeg",
    responsibilities: [
      "Technology planning",
      "IT infrastructure & digital systems",
      "Website, LMS & automation tools",
      "Technical support & innovation",
      "Keeps the systems secure",
    ],
    linkedin: "https://www.linkedin.com/in/sarwar-ali-6991b1277/",
    portfolio: "https://sarwar.theskilltek.com/",
  },
  {
    name: "Ashfaq Ahmed",
    role: "Creative & Design Director",
    image: "/team/ashfaq-ahmed.jpg",
    responsibilities: [
      "Design & creative production",
      "Branding & visual identity",
      "Marketing & social media creatives",
      "Campaigns, event branding & promotional materials",
      "Keeps the brand consistent",
    ],
  },
  {
    name: "Mushtaque Ahmed",
    role: "Chief Operating & Finance Officer",
    short: "COFO",
    image: "/team/mushtaque-ahmed.jpg",
    responsibilities: [
      "Financial management & accounting",
      "Budgeting & cost control",
      "Administrative operations & resource management",
      "Procurement & vendor coordination",
      "Operational planning & compliance",
    ],
  },
  {
    name: "Sajid Ali",
    role: "Executive Member",
    image: "/team/sajid-ali.jpg",
    responsibilities: [
      "Helps run the institute day to day",
      "Student coordination & admissions support",
      "Assist with events, workshops & campaigns",
      "Help maintain records & reports",
    ],
  },
];
