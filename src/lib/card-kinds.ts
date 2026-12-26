/** Cards and certificates: which ones there are, what can be printed on them, and the ready designs. Used by the pages and the drawing. */
export type Group = "card" | "certificate";
export type Kind = { key: string; group: Group; name: string; title: string; /** Ticked at the start */ on: string[] };

export const KINDS: Kind[] = [
  { key: "id", group: "card", name: "ID card", title: "Student ID card", on: ["photo", "father", "course", "cnic", "valid", "qr"] },
  { key: "registration", group: "card", name: "Registration card", title: "Registration card", on: ["photo", "father", "course", "cnic", "joined", "phone", "qr"] },
  { key: "library", group: "card", name: "Library card", title: "Library card", on: ["photo", "father", "course", "valid", "qr"] },
  { key: "exam", group: "card", name: "Exam card", title: "Exam admit card", on: ["photo", "father", "course", "cnic", "qr"] },
  { key: "other-card", group: "card", name: "Other card", title: "Student card", on: ["photo", "father", "course", "qr"] },
  { key: "completion", group: "certificate", name: "Completion", title: "Certificate of Completion", on: ["father", "course", "months", "qr"] },
  { key: "appreciation", group: "certificate", name: "Appreciation", title: "Certificate of Appreciation", on: ["father", "course", "qr"] },
  { key: "bonafide", group: "certificate", name: "Bonafide", title: "Bonafide Certificate", on: ["father", "course", "joined", "cnic", "qr"] },
  { key: "character", group: "certificate", name: "Character", title: "Character Certificate", on: ["father", "course", "qr"] },
  { key: "participation", group: "certificate", name: "Participation", title: "Certificate of Participation", on: ["father", "course", "qr"] },
  { key: "other-certificate", group: "certificate", name: "Other certificate", title: "Certificate", on: ["father", "course", "qr"] },
];
export const kindOf = (key: string) => KINDS.find((k) => k.key === key);

export type Field = { key: string; name: string; for?: Group };
/** The name and the roll number are always printed. */
export const FIELDS: Field[] = [
  { key: "photo", name: "Photo" },
  { key: "father", name: "Father name" },
  { key: "course", name: "Course" },
  { key: "months", name: "Course length", for: "certificate" },
  { key: "cnic", name: "CNIC number" },
  { key: "dob", name: "Date of birth" },
  { key: "phone", name: "Phone", for: "card" },
  { key: "emergency", name: "Guardian phone", for: "card" },
  { key: "address", name: "Address" },
  { key: "joined", name: "Joining date" },
  { key: "valid", name: "Valid until", for: "card" },
  { key: "qr", name: "QR code to check it" },
];
export const fieldsFor = (g: Group) => FIELDS.filter((f) => !f.for || f.for === g);

export const DESIGNS: Record<Group, { key: string; name: string }[]> = {
  card: [
    { key: "band", name: "Band" }, { key: "wave", name: "Wave" }, { key: "side", name: "Side" }, { key: "slant", name: "Slant" },
    { key: "plain", name: "Plain" }, { key: "solid", name: "Full colour" }, { key: "arch", name: "Arch" }, { key: "lines", name: "Lines" },
  ],
  certificate: [
    { key: "classic", name: "Classic" }, { key: "waves", name: "Waves" }, { key: "ribbon", name: "Ribbon" }, { key: "corners", name: "Corners" },
    { key: "fine", name: "Fine lines" }, { key: "laurel", name: "Laurel" }, { key: "crown", name: "Arch" }, { key: "modern", name: "Modern" },
    { key: "steps", name: "Steps" }, { key: "royal", name: "Royal" },
  ],
};

export const COLOURS = [
  { key: "#1553b7", name: "Blue" }, { key: "#123a78", name: "Navy" }, { key: "#0d6f9e", name: "Sea blue" }, { key: "#0b6b66", name: "Teal" },
  { key: "#1b6b3a", name: "Green" }, { key: "#7d1f3a", name: "Maroon" }, { key: "#4d3a94", name: "Purple" }, { key: "#3d4c60", name: "Grey" },
];

/** What is printed. Only the ticked things are kept in it. */
export type Facts = { name: string; roll: string } & Partial<Record<"father" | "gender" | "course" | "months" | "cnic" | "dob" | "phone" | "emergency" | "address" | "joined" | "valid", string>>;
export type Look = { kind: string; title: string; design: string; portrait: boolean; colour: string; words: string; back: boolean; qr: boolean; photo: boolean };

/** The sentence of a certificate. ** around a word makes it bold. */
export function sentence(kind: string, f: Facts, institute: string, own: string): string {
  if (own.trim()) return own.trim();
  const course = f.course ? `**${f.course}**` : "";
  const months = f.months ? `${f.months} month ` : "";
  switch (kind) {
    case "completion": return course ? `has successfully completed the ${months}course ${course} at **${institute}**.` : `has successfully completed the ${months}course at **${institute}**.`;
    case "appreciation": return `is given this certificate for hard work and very good performance${course ? ` in the course ${course}` : ""}.`;
    case "bonafide": return `is a bonafide student of **${institute}**${course ? `, enrolled in the course ${course}` : ""}${f.joined ? ` since ${f.joined}` : ""}.`;
    case "character": return `has been a student of **${institute}**${course ? ` in the course ${course}` : ""}. During this time, the conduct and character of the student were good.`;
    case "participation": return `took part in the activities of **${institute}**${course ? ` as a student of ${course}` : ""}.`;
    default: return `is a student of **${institute}**${course ? ` in the course ${course}` : ""}.`;
  }
}
