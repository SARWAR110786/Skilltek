-- A notice can be for one batch only (its students and its teacher). Empty for every old notice: they stay for everyone.
set local role skilltek_app;
set local lock_timeout = '5s';
alter table public."Notice" add column "batchId" text references public."Batch"(id) on delete restrict;
create index "Notice_batchId_idx" on public."Notice"("batchId");
reset role;
