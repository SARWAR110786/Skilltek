-- Staff logins with limits: one new table. No existing table, column or row is changed.
-- A row here limits an office login. The logins that exist now have no row, so they stay exactly as they are.
create table public."StaffLogin" (
  "userId" text primary key references public."User"(id) on delete cascade,
  job text not null default '',
  areas text[] not null default '{}',
  "mayDelete" boolean not null default false,
  "createdAt" timestamp(3) not null default now()
);
alter table public."StaffLogin" enable row level security;
