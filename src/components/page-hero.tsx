import Link from "next/link";

export function PageHero({
  title,
  subtitle,
}: {
  /** Kept so pages can say what they are for; the design does not print it. */
  eyebrow?: string;
  title: string;
  subtitle: string;
}) {
  return (
    <section className="sky-band on-dark text-white">
      <div className="mx-auto max-w-[1280px] px-5 pb-14 pt-6 sm:px-8 lg:pb-20 lg:pt-8">
        <nav aria-label="You are here" className="mb-8 lg:mb-12">
          <Link href="/" className="underline underline-offset-4">Home</Link> <span aria-hidden="true">/</span> {title}
        </nav>
        <h1 className="text-[clamp(40px,5.4vw,76px)] leading-[1.02]">{title}</h1>
        <p className="mt-4 max-w-2xl text-xl leading-relaxed">{subtitle}</p>
      </div>
    </section>
  );
}
