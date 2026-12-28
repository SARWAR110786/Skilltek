-- Course batches: Course -> Batch -> Students. Three new tables, an empty batch column on the records that belong
-- to a batch, and a Main batch for every course with its students and teacher of today. Old records are not changed.
set local role skilltek_app;
set local lock_timeout = '5s';

create type public."BatchStatus" as enum ('ACTIVE', 'COMPLETED');

create table public."Batch" (
  id text primary key,
  "courseId" text not null references public."Course"(id) on delete restrict,
  name text not null,
  days text[] not null default '{}',
  "startTime" text,
  "endTime" text,
  room text,
  "startDate" timestamp(3),
  "endDate" timestamp(3),
  seats integer check (seats is null or seats > 0),
  fee double precision check (fee is null or fee >= 0),
  status public."BatchStatus" not null default 'ACTIVE',
  "createdAt" timestamp(3) not null default now(),
  "updatedAt" timestamp(3) not null default now()
);
create index "Batch_courseId_idx" on public."Batch"("courseId");

create table public."BatchStudent" (
  id text primary key,
  "batchId" text not null references public."Batch"(id) on delete restrict,
  "studentId" text not null references public."Student"(id) on delete cascade,
  "joinedAt" timestamp(3) not null default now(),
  "leftAt" timestamp(3),
  fee double precision check (fee is null or fee >= 0),
  check ("leftAt" is null or "leftAt" >= "joinedAt")
);
create index "BatchStudent_batchId_idx" on public."BatchStudent"("batchId");
create index "BatchStudent_studentId_idx" on public."BatchStudent"("studentId");
-- A student is in a batch only once at a time.
create unique index "BatchStudent_open" on public."BatchStudent"("batchId", "studentId") where "leftAt" is null;

create table public."BatchTeacher" (
  id text primary key,
  "batchId" text not null references public."Batch"(id) on delete restrict,
  "teacherId" text not null references public."Teacher"(id) on delete cascade,
  "fromDate" timestamp(3) not null default now(),
  "toDate" timestamp(3),
  check ("toDate" is null or "toDate" >= "fromDate")
);
create index "BatchTeacher_batchId_idx" on public."BatchTeacher"("batchId");
create index "BatchTeacher_teacherId_idx" on public."BatchTeacher"("teacherId");
-- One teacher at a time for a batch.
create unique index "BatchTeacher_open" on public."BatchTeacher"("batchId") where "toDate" is null;

-- The records that belong to a batch. Empty for old records and for work set for all batches of a course.
alter table public."Attendance" add column "batchId" text references public."Batch"(id) on delete restrict;
alter table public."Quiz" add column "batchId" text references public."Batch"(id) on delete restrict;
alter table public."Assignment" add column "batchId" text references public."Batch"(id) on delete restrict;
alter table public."Assessment" add column "batchId" text references public."Batch"(id) on delete restrict;
alter table public."Challan" add column "batchId" text references public."Batch"(id) on delete restrict;
create index "Attendance_batchId_idx" on public."Attendance"("batchId");
create index "Quiz_batchId_idx" on public."Quiz"("batchId");
create index "Assignment_batchId_idx" on public."Assignment"("batchId");
create index "Assessment_batchId_idx" on public."Assessment"("batchId");
create index "Challan_batchId_idx" on public."Challan"("batchId");

-- A student in two batches is marked in each: one attendance per student, day and batch. Old rows (empty batch) stay one per day.
create unique index "Attendance_student_date_batch" on public."Attendance"("studentId", date, "batchId") nulls not distinct;
alter table public."Attendance" drop constraint if exists "Attendance_studentId_date_key";
drop index if exists public."Attendance_studentId_date_key";

-- Every course gets its first batch, running, also for a course that is switched off: its students may still be active.
insert into public."Batch" (id, "courseId", name, "startDate", "endDate")
  select 'b_' || c.id, c.id, 'Main batch', c."startDate", c."endDate" from public."Course" c;
-- Joined on the admission day, or on the first day with attendance if that is earlier, so old attendance shows in the batch.
-- Students who left (dropout, passout) are in the history only; Inactive is a short login block and keeps the batch.
insert into public."BatchStudent" (id, "batchId", "studentId", "joinedAt", "leftAt")
  select 'bs_' || s.id, 'b_' || s."courseId", s.id,
    least(s."admissionDate", coalesce((select min(a.date) from public."Attendance" a where a."studentId" = s.id), s."admissionDate")),
    case when s."exitReason" is null then null else greatest(s."admissionDate", now()) end
  from public."Student" s where s."courseId" is not null;
insert into public."BatchTeacher" (id, "batchId", "teacherId", "fromDate")
  select 'bt_' || c.id, 'b_' || c.id, c."teacherId", c."createdAt" from public."Course" c where c."teacherId" is not null;

-- Keeps batches in step however a course or student is saved (forms, imports, admissions).
create or replace function public.batch_place(p_student text, p_course text) returns void language plpgsql set search_path = public as $$
declare b text;
begin
  if p_course is null then return; end if;
  if exists (select 1 from "BatchStudent" m join "Batch" x on x.id = m."batchId" where m."studentId" = p_student and m."leftAt" is null and x."courseId" = p_course) then return; end if;
  select x.id into b from "Batch" x where x."courseId" = p_course and x.status = 'ACTIVE'
    order by (x.seats is not null and (select count(*) from "BatchStudent" m where m."batchId" = x.id and m."leftAt" is null) >= x.seats), x."createdAt" limit 1;
  if b is null then select x.id into b from "Batch" x where x."courseId" = p_course order by x."createdAt" limit 1; end if;
  if b is null then return; end if;
  insert into "BatchStudent" (id, "batchId", "studentId") values (gen_random_uuid()::text, b, p_student);
end $$;

create or replace function public.batch_course_added() returns trigger language plpgsql set search_path = public as $$
begin
  insert into "Batch" (id, "courseId", name, "startDate", "endDate") values ('b_' || new.id, new.id, 'Main batch', new."startDate", new."endDate");
  if new."teacherId" is not null then
    insert into "BatchTeacher" (id, "batchId", "teacherId") values (gen_random_uuid()::text, 'b_' || new.id, new."teacherId");
  end if;
  return new;
end $$;
create trigger batch_course_added after insert on public."Course" for each row execute function public.batch_course_added();

create or replace function public.batch_course_teacher() returns trigger language plpgsql set search_path = public as $$
declare b text;
begin
  if new."teacherId" is not distinct from old."teacherId" then return new; end if;
  -- Only a course with one running batch: with several, teachers are given per batch.
  if (select count(*) from "Batch" x where x."courseId" = new.id and x.status = 'ACTIVE') <> 1 then return new; end if;
  select x.id into b from "Batch" x where x."courseId" = new.id and x.status = 'ACTIVE';
  if exists (select 1 from "BatchTeacher" t where t."batchId" = b and t."toDate" is null and t."teacherId" is not distinct from new."teacherId") then return new; end if;
  update "BatchTeacher" set "toDate" = greatest("fromDate", now()) where "batchId" = b and "toDate" is null;
  if new."teacherId" is not null then
    insert into "BatchTeacher" (id, "batchId", "teacherId") values (gen_random_uuid()::text, b, new."teacherId");
  end if;
  return new;
end $$;
create trigger batch_course_teacher after update of "teacherId" on public."Course" for each row execute function public.batch_course_teacher();

create or replace function public.batch_student_saved() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new."exitReason" is null then perform batch_place(new.id, new."courseId"); end if;
    return new;
  end if;
  -- A new course: the batches of the old course end today; old records stay with them.
  if new."courseId" is distinct from old."courseId" then
    update "BatchStudent" m set "leftAt" = greatest(m."joinedAt", now()) from "Batch" x
      where x.id = m."batchId" and m."studentId" = new.id and m."leftAt" is null and x."courseId" is not distinct from old."courseId";
  end if;
  -- Leaving the institute (dropout, passout) ends every batch. Inactive is only a short login block and keeps the batch.
  if new."exitReason" is not null then
    update "BatchStudent" set "leftAt" = greatest("joinedAt", now()) where "studentId" = new.id and "leftAt" is null;
  else
    perform batch_place(new.id, new."courseId");
  end if;
  return new;
end $$;
create trigger batch_student_added after insert on public."Student" for each row execute function public.batch_student_saved();
create trigger batch_student_changed after update of "courseId", "exitReason" on public."Student" for each row execute function public.batch_student_saved();

-- Like the other SkillTek tables: row level security on, no access for the public API roles.
alter table public."Batch" enable row level security;
alter table public."BatchStudent" enable row level security;
alter table public."BatchTeacher" enable row level security;
reset role;
do $$ begin
  revoke all on public."Batch", public."BatchStudent", public."BatchTeacher" from anon, authenticated;
  revoke all on function public.batch_place(text, text), public.batch_course_added(), public.batch_course_teacher(), public.batch_student_saved() from anon, authenticated, public;
exception when undefined_object then null; end $$;
