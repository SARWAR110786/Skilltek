import type { AreaKey } from "@/lib/staff-areas";

/** What each import file looks like. Used by the page, the template and the reader. */
export type Column = { key: string; name: string; also?: string[]; need?: boolean; example: string; help?: string };
export type ImportKind = "courses" | "teachers" | "challans" | "expenses" | "attendance" | "admissions" | "marks" | "employees";

type Kind = { title: string; one: string; many: string; most: number; columns: Column[]; notes: string[] };

export const IMPORTS: Record<ImportKind, Kind> = {
  courses: {
    title: "Add many courses from a file", one: "course", many: "courses", most: 200,
    columns: [
      { key: "title", name: "Title", also: ["course", "coursename"], need: true, example: "Web Development" },
      { key: "description", name: "Description", need: true, example: "Learn to build websites from the start" },
      { key: "start", name: "Start Date", need: true, example: "01 Jan 2027" },
      { key: "end", name: "End Date", need: true, example: "30 Jun 2027" },
      { key: "active", name: "Active", example: "Yes" },
    ],
    notes: ["The course code for roll numbers is made by itself.", "Choose the teacher after the import, in Teachers."],
  },
  teachers: {
    title: "Add many teachers from a file", one: "teacher", many: "teachers", most: 100,
    columns: [
      { key: "name", name: "Name", also: ["fullname", "teacher"], need: true, example: "Sana Memon" },
      { key: "email", name: "Email", need: true, example: "sana@example.com" },
      { key: "password", name: "Password", need: true, example: "Pass@123" },
      { key: "phone", name: "Phone", also: ["mobile", "contact"], example: "0300-1234567" },
      { key: "cnic", name: "CNIC", example: "41409-1234567-1" },
      { key: "courses", name: "Courses", also: ["course"], example: "Web Development; English", help: "More than one: put ; between them" },
    ],
    notes: ["This also makes their logins.", "Add the courses first."],
  },
  challans: {
    title: "Add old and new fees from a file", one: "fee", many: "fees", most: 2000,
    columns: [
      { key: "roll", name: "Roll No", also: ["rollnumber", "roll"], need: true, example: "CA-26-001-01" },
      { key: "month", name: "Fee Month", also: ["month"], example: "December 2026" },
      { key: "title", name: "Fee", also: ["particulars", "feename"], example: "Monthly fee" },
      { key: "amount", name: "Amount", also: ["amountpkr", "feeamount"], need: true, example: "3500" },
      { key: "due", name: "Due Date", need: true, example: "10 Dec 2026" },
      { key: "paid", name: "Paid", also: ["paidpkr", "paidamount"], example: "3500", help: "Leave it empty if nothing is paid" },
      { key: "paidDate", name: "Paid Date", example: "08 Dec 2026" },
      { key: "method", name: "Payment Method", example: "Cash" },
      { key: "notes", name: "Notes", example: "" },
    ],
    notes: ["Add the students first. The roll number finds the student.", "Paid fees count in the monthly report of the month they were paid."],
  },
  expenses: {
    title: "Add many expenses from a file", one: "expense", many: "expenses", most: 2000,
    columns: [
      { key: "date", name: "Date", need: true, example: "05 Dec 2026" },
      { key: "title", name: "Expense", also: ["title"], need: true, example: "Office rent for December" },
      { key: "category", name: "Category", need: true, example: "Rent" },
      { key: "amount", name: "Amount", also: ["amountpkr"], need: true, example: "25000" },
      { key: "method", name: "Paid By", also: ["paymentmethod"], example: "Cash" },
      { key: "notes", name: "Notes", example: "" },
    ],
    notes: [],
  },
  attendance: {
    title: "Add attendance from a file", one: "attendance mark", many: "attendance marks", most: 5000,
    columns: [
      { key: "roll", name: "Roll No", also: ["rollnumber", "roll"], need: true, example: "CA-26-001-01" },
      { key: "date", name: "Date", need: true, example: "05 Dec 2026" },
      { key: "status", name: "Status", need: true, example: "Present", help: "Present or Absent, or P or A" },
    ],
    notes: ["One row for each student and day."],
  },
  admissions: {
    title: "Add admission forms from a file", one: "form", many: "forms", most: 1000,
    columns: [
      { key: "name", name: "Name", also: ["fullname"], need: true, example: "Ali Khan" },
      { key: "phone", name: "Phone", also: ["mobile", "contact"], need: true, example: "0300-1234567" },
      { key: "email", name: "Email", example: "ali@example.com" },
      { key: "course", name: "Program", also: ["course"], example: "Web Development" },
      { key: "message", name: "Message", example: "" },
      { key: "received", name: "Received", also: ["date"], example: "05 Dec 2026" },
      { key: "status", name: "Status", example: "New", help: "New, Contacted, Admitted or Closed" },
    ],
    notes: [],
  },
  marks: {
    title: "Add marks from a file", one: "result", many: "results", most: 1000,
    columns: [
      { key: "roll", name: "Roll No", also: ["rollnumber", "roll"], need: true, example: "CA-26-001-01" },
      { key: "marks", name: "Marks", also: ["obtained"], need: true, example: "45" },
      { key: "status", name: "Status", example: "Marked", help: "Marked, Absent or Not submitted" },
      { key: "remarks", name: "Remarks", example: "" },
    ],
    notes: ["Tip: download this sheet as CSV, write the marks in it and import the same file."],
  },
  employees: {
    title: "Add many employees from a file", one: "employee", many: "employees", most: 300,
    columns: [
      { key: "name", name: "Name", also: ["fullname"], need: true, example: "Nadia Khan" },
      { key: "job", name: "Job", example: "Accountant" },
      { key: "phone", name: "Phone", also: ["mobile", "contact"], example: "0300-1234567" },
      { key: "joined", name: "Joining Date", also: ["joindate", "dateofjoining"], example: "01 Jan 2026" },
      { key: "fixed", name: "Full Salary", also: ["salary", "fullsalaryrs"], example: "30000" },
      { key: "profit", name: "Profit Share", also: ["profitshare", "profit"], example: "", help: "In percent" },
    ],
    notes: ["Teachers are in the list already, so leave them out."],
  },
};
/** The part of the office an import belongs to, for staff logins with limits. */
export const IMPORT_AREA: Record<ImportKind, AreaKey> = { courses: "courses", teachers: "teachers", challans: "fees", expenses: "money", attendance: "attendance", admissions: "admissions", marks: "tests", employees: "money" };
export const isImportKind = (k: string): k is ImportKind => Object.hasOwn(IMPORTS, k);
export const headKey = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
