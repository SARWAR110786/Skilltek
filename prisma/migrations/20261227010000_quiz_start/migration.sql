-- One new table. No existing table, column or row is changed.
-- When a student started a quiz, and the answers so far. The time is counted from here, not from the page.
create table "QuizStart" (
  "quizId" text not null references "Quiz"(id) on delete cascade,
  "studentId" text not null references "Student"(id) on delete cascade,
  "startedAt" timestamp(3) not null default now(),
  answers jsonb,
  leaves integer not null default 0,
  primary key ("quizId", "studentId")
);
create index "QuizStart_studentId_idx" on "QuizStart"("studentId");
alter table "QuizStart" enable row level security;
