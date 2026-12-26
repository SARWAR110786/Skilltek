import { connection } from "next/server";
import { Card, PageHeader } from "@/components/ui";
import type { Facts, Look } from "@/lib/card-kinds";
import { draw } from "@/lib/card-draw";
import { measure, toSvg } from "@/lib/card-out";
import { office, paper } from "@/lib/cards";
import { requireUser } from "@/lib/guard";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

export default async function StudentCardsPage() {
  await connection();
  const user = await requireUser("STUDENT");
  const [o, me] = await Promise.all([office(), prisma.student.findUnique({ where: { userId: user.id }, select: { id: true, photo: { select: { updatedAt: true } }, issuedCards: { orderBy: [{ date: "desc" }, { createdAt: "desc" }], include: { sign: true } } } })]);
  const cards = (me?.issuedCards ?? []).map((c) => {
    const look = c.look as unknown as Look, photo = look.photo && me?.photo ? `/api/student-photo/${me.id}?v=${me.photo.updatedAt.getTime()}` : null;
    return { ...c, portrait: look.portrait, svg: toSvg(draw(paper(o, c.sign, look, c.facts as unknown as Facts, c.date, Boolean(photo)), measure), `${c.id}-`, { logo: o.logoUrl, photo, sign: c.sign?.data ? `/api/cards/sign?v=${c.sign.id}` : null }) };
  });
  const show = (title: string, list: typeof cards) => list.length > 0 && (
    <section className="mb-8"><h2 className="mb-3 text-xl font-semibold text-slate-900">{title}</h2>
      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => (
          <Card key={c.id} className="min-w-0 overflow-hidden">
            <div className="grid h-64 place-items-center bg-slate-200 p-4"><div role="img" aria-label={c.title} className={c.portrait ? "h-full [&>svg]:h-full [&>svg]:w-auto" : "w-full [&>svg]:max-h-56 [&>svg]:w-full"} dangerouslySetInnerHTML={{ __html: c.svg }} /></div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-5"><div className="min-w-0"><h3 className="text-lg font-semibold text-slate-900">{c.title}</h3><p className="text-slate-600">{formatDate(c.date)}</p></div><a href={`/api/cards/pdf?id=${c.id}`} target="_blank" rel="noreferrer" className="btn-row" aria-label={`Download ${c.title}`}>Download</a></div>
          </Card>
        ))}
      </div>
    </section>
  );
  return (
    <div>
      <PageHeader title="Cards and certificates" subtitle={`Anyone can check them with your roll number at ${o.verify.replace(/^https?:\/\//, "")}`} />
      {show("Certificates", cards.filter((c) => c.certificate))}
      {show("Cards", cards.filter((c) => !c.certificate))}
      {!cards.length && <Card className="px-5 py-14 text-center text-slate-600">Nothing yet. When your institute gives you a card or a certificate, it is shown here.</Card>}
    </div>
  );
}
