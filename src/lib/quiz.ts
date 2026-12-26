import { prisma } from "@/lib/prisma";

const read = async (id: string) =>
  await prisma.quiz.findUnique({ where: { id }, include: { course: { select: { title: true } }, questions: { orderBy: { order: "asc" }, include: { question: true } } } });
const kept = new Map<string, { until: number; value: ReturnType<typeof read> }>();

/**
 * One quiz with its questions, kept for 15 seconds: when a whole class opens it together, the database is asked once
 * and not once for each student. The caller must check that the student is in the course of the quiz.
 */
export function quizOf(id: string) {
  const old = kept.get(id);
  if (old && old.until > Date.now()) return old.value;
  for (const [k, v] of kept) if (v.until <= Date.now()) kept.delete(k);
  const value = read(id).then((q) => { if (!q) kept.delete(id); return q; });
  kept.set(id, { until: Date.now() + 15_000, value });
  value.catch(() => kept.delete(id));
  return value;
}

/** The student with the own start and result of one quiz, in one question to the database. */
export const studentInQuiz = (userId: string, quizId: string) =>
  prisma.student.findUnique({ where: { userId }, select: { id: true, courseId: true, quizAttempts: { where: { quizId } }, quizStarts: { where: { quizId } } } });

/** Answers may arrive a little late: when a class ends together, or when the internet was away for a moment. */
export const EXTRA_SECONDS = 120;
export const secondsLeft = (startedAt: Date, minutes: number) => Math.round((startedAt.getTime() - Date.now()) / 1000) + minutes * 60;
