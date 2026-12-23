import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { SocialIcons } from "@/components/social-links";
import { INSTITUTE } from "@/lib/institute";
import { FitScreen } from "./FitScreen";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in | SkillTek Institute" };

const link = "font-semibold underline decoration-2 underline-offset-4";

export default function LoginPage() {
  return (
    <main className="site sky-band on-dark relative h-dvh [@media(max-height:480px)]:h-auto overflow-clip text-lg text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="drift absolute -left-[10vw] top-[30%] h-[44vw] w-[44vw] rounded-full bg-[radial-gradient(closest-side,rgb(120_205_255/0.45),transparent)]" />
        <div className="drift-back absolute -right-[8vw] -top-[10vw] h-[46vw] w-[46vw] rounded-full bg-[radial-gradient(closest-side,rgb(8_40_140/0.6),transparent)]" />
      </div>
      <div className="relative mx-auto flex h-dvh [@media(max-height:480px)]:h-auto max-w-[1500px] flex-col px-4 sm:px-8 lg:px-12">
        <header className="flex shrink-0 items-center justify-between gap-4 py-2.5 lg:py-3.5">
          <Link href="/" aria-label={`${INSTITUTE.name} home`} className="flex items-center gap-3 py-2"><Logo onBlue className="h-6 w-auto lg:h-7" /><span className="font-display text-xl leading-none max-sm:hidden lg:text-2xl">Institute</span></Link>
          <div className="flex items-center gap-4 lg:gap-6"><SocialIcons /><Link href="/" className={`${link} whitespace-nowrap max-sm:hidden`}>Back to the website</Link></div>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-16">
            <div className="hidden lg:block">
              <p className="font-display text-[clamp(34px,min(4.4vw,8.4vh),84px)] leading-[1.02] tracking-[-0.03em]">Your class on one page</p>
              <p className="mt-[1.6vh] text-[clamp(18px,1.5vw,26px)]">Attendance, assignments, quizzes, fees and results.</p>
              <div className="mt-[3.4vh] w-[min(100%,calc((100dvh-17.5rem)*1.62))] [perspective:1600px]">
                <div className="origin-left rounded-2xl bg-slate-900 p-2.5 shadow-[0_50px_80px_-30px_rgb(4_20_70/0.9)] [transform:rotateY(10deg)_rotateX(3deg)]"><Image src="/portal/student-home.webp" alt="The first page of the student portal, with sample data" width={1200} height={750} priority className="h-auto w-full rounded-lg" /></div>
              </div>
            </div>
            <div className="flex h-full min-h-0 items-center">
              <FitScreen className="login-fit mx-auto w-full max-w-[520px]">
              <div id="login-form" className="text-slate-900"><Suspense fallback={null}><LoginForm /></Suspense></div>
              <p className="relative z-20 mt-4 text-center">New student? <Link href="/admissions" className={link}>Apply for admission</Link></p>
              <p className="relative z-20 mt-1 text-center">Forgot your password? <a href={INSTITUTE.whatsapp} className={link}>Ask the office</a></p>
              </FitScreen>
            </div>
        </div>
      </div>
    </main>
  );
}
