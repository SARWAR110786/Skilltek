-- Cards and certificates: four new tables. Nothing that exists is changed.
create table "StudentPhoto" (
  "studentId" text primary key references "Student"(id) on delete cascade,
  data bytea not null,
  "updatedAt" timestamp(3) not null default now()
);
create table "CardStyle" (
  kind text primary key,
  look jsonb not null
);
create table "CardSign" (
  id text primary key,
  name text not null default '',
  job text not null default '',
  data bytea,
  "createdAt" timestamp(3) not null default now()
);
create table "IssuedCard" (
  id text primary key,
  "studentId" text not null references "Student"(id) on delete cascade,
  kind text not null,
  certificate boolean not null,
  title text not null,
  look jsonb not null,
  facts jsonb not null,
  date timestamp(3) not null,
  batch text not null,
  "signId" text references "CardSign"(id) on delete set null,
  "createdAt" timestamp(3) not null default now()
);
create index "IssuedCard_studentId_idx" on "IssuedCard"("studentId");
create index "IssuedCard_batch_idx" on "IssuedCard"(batch);
create index "IssuedCard_createdAt_idx" on "IssuedCard"("createdAt");
create index "CardSign_createdAt_idx" on "CardSign"("createdAt");

alter table "StudentPhoto" enable row level security;
alter table "CardStyle" enable row level security;
alter table "CardSign" enable row level security;
alter table "IssuedCard" enable row level security;
