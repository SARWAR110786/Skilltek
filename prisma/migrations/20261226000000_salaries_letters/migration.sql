-- Salaries, employee letters and fee reminders. New tables only: no existing table, column or row is changed.
create table "Staff" (
  id text primary key,
  "teacherId" text references "Teacher"(id) on delete set null,
  name text not null, job text not null default '', phone text, "joiningDate" timestamp(3),
  active boolean not null default true,
  "payFixed" double precision, "payPercent" double precision, "payPerStudent" double precision, "payProfit" double precision,
  "countAllStudents" boolean not null default false,
  "createdAt" timestamp(3) not null default now(), "updatedAt" timestamp(3) not null,
  check ("payFixed" >= 0 and "payPerStudent" >= 0 and "payPercent" between 0 and 100 and "payProfit" between 0 and 100)
);
create unique index "Staff_teacherId_key" on "Staff"("teacherId");

create table "Salary" (
  id text primary key,
  "staffId" text not null references "Staff"(id) on delete restrict,
  month integer not null check (month between 1 and 12), year integer not null,
  bonus double precision not null default 0 check (bonus >= 0), advance double precision not null default 0 check (advance >= 0), deduction double precision not null default 0 check (deduction >= 0),
  note text, lines jsonb, name text, job text, earned double precision, net double precision,
  "approvedAt" timestamp(3), "approvedBy" text,
  paid double precision not null default 0, "paidAt" timestamp(3), "paidMethod" text,
  "createdAt" timestamp(3) not null default now(), "updatedAt" timestamp(3) not null
);
create unique index "Salary_staffId_year_month_key" on "Salary"("staffId", year, month);
create index "Salary_year_month_idx" on "Salary"(year, month);

-- An approved salary stays as it is. Only the payment may still be written down.
create function keep_approved_salary() returns trigger language plpgsql set search_path = '' as $$
begin
  if old."approvedAt" is null then return coalesce(new, old); end if;
  if tg_op = 'DELETE' or (new.bonus, new.advance, new.deduction, new.lines, new.earned, new.net, new."approvedAt", new."staffId", new.month, new.year) is distinct from (old.bonus, old.advance, old.deduction, old.lines, old.earned, old.net, old."approvedAt", old."staffId", old.month, old.year) then
    raise exception 'approved salary is locked' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger keep_approved_salary before update or delete on "Salary" for each row execute function keep_approved_salary();

-- Which expense was made by the approval of a month ("2026-12"). A month cannot be approved twice.
create table "SalaryMonth" (key text primary key, "expenseId" text not null);
create unique index "SalaryMonth_expenseId_key" on "SalaryMonth"("expenseId");

create table "Letter" (
  id text primary key,
  "staffId" text references "Staff"(id) on delete set null,
  kind text not null check (kind in ('OFFER','APPOINTMENT','EXPERIENCE','WARNING')),
  "refNo" text not null, date timestamp(3) not null,
  "toTitle" text not null default '', "toName" text not null, job text not null default '',
  subject text not null, body text not null, "signName" text not null, "signJob" text not null default '', details jsonb,
  "createdAt" timestamp(3) not null default now(), "updatedAt" timestamp(3) not null
);
create unique index "Letter_refNo_key" on "Letter"("refNo");
create index "Letter_date_idx" on "Letter"(date);
create index "Letter_staffId_idx" on "Letter"("staffId");

create table "Letterhead" (
  id text primary key default 'own',
  data bytea not null check (octet_length(data) <= 4000000),
  type text not null check (type in ('pdf','jpg')), "fileName" text not null default '', "useOwn" boolean not null default true,
  "topCm" double precision not null default 5 check ("topCm" between 1 and 15), "bottomCm" double precision not null default 3 check ("bottomCm" between 1 and 10),
  "updatedAt" timestamp(3) not null
);

-- When a student was last reminded of the fee on WhatsApp.
create table "FeeReminder" ("studentId" text primary key, at timestamp(3) not null);

-- Same protection as every other table: the public Supabase API roles get no access.
alter table "Staff" enable row level security;
alter table "Salary" enable row level security;
alter table "SalaryMonth" enable row level security;
alter table "Letter" enable row level security;
alter table "Letterhead" enable row level security;
alter table "FeeReminder" enable row level security;
