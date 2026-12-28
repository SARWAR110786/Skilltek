import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EXTRA_SECONDS, quizOf, secondsLeft, studentInQuiz , quizIsFor } from "@/lib/quiz";

type Answers = Record<string, string>;
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const twice = (e: unknown) => (e as { code?: string })?.code === "P2002";

/**
 * Start, save and submit a quiz. The browser sends the same thing again until it gets an answer, so every step may
 * arrive two times without harm. 503 means "try again".
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Other websites cannot send this type without asking first.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return reply({ error: "Wrong request." }, 415);
  try {
    const user = await getSession();
    if (!user || user.role !== "STUDENT") return reply({ error: "Please sign in again." }, 401);
    const { id } = await params;
    const text = await req.text();
    if (text.length > 60_000) return reply({ error: "Wrong request." }, 413);
    const body = JSON.parse(text || "{}") as { do?: string; answers?: Answers; leaves?: number; violated?: boolean };
    const [quiz, student] = await Promise.all([quizOf(id), studentInQuiz(user.id, id)]);
    if (!quiz || !student || quiz.status !== "ASSIGNED" || !quizIsFor(quiz, student)) return reply({ error: "This quiz is not open for you any more. Please tell your teacher." }, 404);

    const result = (a: { score: number; total: number; violated: boolean }) => reply({ result: { score: a.score, total: a.total, violated: a.violated } });
    if (student.quizAttempts[0]) return result(student.quizAttempts[0]);

    const me = { quizId: id, studentId: student.id }, key = { quizId_studentId: me };
    const known = new Set(quiz.questions.map((q) => q.questionId));
    const answers: Answers = Object.fromEntries(Object.entries(body.answers ?? {}).filter(([k, v]) => known.has(k) && /^[A-D]$/.test(String(v))));
    let start = student.quizStarts[0];
    if (!start) {
      try { start = await prisma.quizStart.create({ data: me }); } catch (e) {
        if (!twice(e)) throw e;
        start = (await prisma.quizStart.findUnique({ where: key }))!;
      }
    }
    const left = secondsLeft(start.startedAt, quiz.durationMinutes), inTime = left > -EXTRA_SECONDS;
    if (body.do === "start") return reply({ left, leaves: start.leaves });
    if (body.do === "save") {
      if (inTime) await prisma.quizStart.update({ where: key, data: { answers, leaves: Math.max(start.leaves, Math.min(9, Number(body.leaves) || 0)) }, select: { quizId: true } });
      return reply({ left });
    }
    if (body.do !== "submit") return reply({ error: "Wrong request." }, 400);

    // After the end only the answers that were saved in time count.
    const mine = inTime ? answers : ((start.answers ?? {}) as Answers), violated = body.violated === true;
    let score = 0, total = 0;
    for (const { questionId, question } of quiz.questions) { total += question.marks; if (mine[questionId] && mine[questionId] === question.correctOption) score += question.marks; }
    try {
      return result(await prisma.quizAttempt.create({ data: { ...me, score: violated ? 0 : score, total, answers: mine, violated } }));
    } catch (e) {
      if (!twice(e)) throw e;
      return result((await prisma.quizAttempt.findUnique({ where: key }))!);
    }
  } catch (e) {
    if (e instanceof SyntaxError) return reply({ error: "Wrong request." }, 400);
    if ((e as { code?: string })?.code === "PLAN_ENDED") return reply({ error: "This institute cannot save quizzes now. Please tell your teacher." }, 403);
    console.error("[quiz]", e);
    return reply({ again: true }, 503);
  }
}
