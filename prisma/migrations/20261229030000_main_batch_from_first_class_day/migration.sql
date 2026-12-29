-- The old attendance page listed every current student of a course on every class day, also days before they joined.
-- Keep it that way: a student's Main batch starts on the course's first class day. Totals still start on the admission day.
set local role skilltek_app;
set local lock_timeout = '5s';
update public."BatchStudent" m set "joinedAt" = f.first_day
from (select x."courseId", min(a.date) first_day from public."Attendance" a join public."Student" x on x.id = a."studentId" where x."courseId" is not null group by 1) f
where m.id like 'bs\_%' and m."batchId" = 'b_' || f."courseId" and m."joinedAt" > f.first_day;
reset role;
