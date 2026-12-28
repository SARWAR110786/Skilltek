-- "Join courses": a batch remembers the course it came from, so the join can be undone for 30 days.
set local role skilltek_app;
set local lock_timeout = '5s';
alter table public."Batch" add column "joinedFromId" text references public."Course"(id) on delete restrict, add column "joinedAt" timestamp(3), add column "joinUndo" jsonb;
create index "Batch_joinedFromId_idx" on public."Batch"("joinedFromId");
reset role;
