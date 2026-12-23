import Image from "next/image";
import Link from "next/link";
import { Download, ShieldCheck } from "lucide-react";
import { TiltCard } from "@/components/tilt-card";

/** Two things people come for by name: check a student or certificate, and get the phone app. */
export function VerifyAndApp() {
  return (
    <section id="verify-app" className="bg-white pt-20 lg:pt-32" aria-label="Verify status and phone app">
      <div className="mx-auto grid max-w-[1280px] gap-4 px-5 sm:px-8 lg:grid-cols-2 lg:gap-5">
        <TiltCard lean={3} className="rounded-3xl bg-[linear-gradient(160deg,#eef6ff,#b9dbff)] text-slate-900">
          <div className="relative z-10 flex h-full flex-col p-7 sm:p-10">
            <span aria-hidden="true" className="grid h-18 w-18 place-items-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-[0_18px_34px_-14px_rgb(10_73_189/0.9)]"><ShieldCheck className="h-9 w-9" /></span>
            <h2 className="mt-8 text-[clamp(32px,3.6vw,48px)] leading-[1.05]">Verify status</h2>
            <p className="mt-3 max-w-md text-xl leading-relaxed">Write a roll number to check if a student or a certificate is real.</p>
            <form action="/verify" method="get" className="mt-auto flex flex-wrap gap-3 pt-10">
              <input name="roll" required maxLength={40} autoComplete="off" spellCheck={false} aria-label="Roll number" placeholder="Roll number" className="min-h-15 min-w-0 flex-[1_1_200px] rounded-full border border-slate-500 bg-white px-6 text-xl outline-none transition placeholder:text-slate-600 focus:border-brand-600 focus:ring-4 focus:ring-brand-300" />
              <button type="submit" className="min-h-15 cursor-pointer rounded-full bg-slate-900 px-8 text-lg font-semibold text-white transition-colors hover:bg-brand-700">Check status</button>
            </form>
          </div>
        </TiltCard>
        <TiltCard lean={3} className="night on-dark overflow-hidden rounded-3xl text-white">
          <div className="relative z-10 grid h-full grid-cols-[1.25fr_1fr] gap-5 pl-7 sm:pl-10">
            <div className="flex flex-col py-7 sm:py-10">
              <span aria-hidden="true" className="grid h-18 w-18 place-items-center rounded-2xl bg-white text-brand-700"><Download className="h-9 w-9" /></span>
              <h2 className="mt-8 text-[clamp(32px,3.6vw,48px)] leading-[1.05]">Get our app</h2>
              <p className="mt-3 text-xl leading-relaxed">Classes, results, fees and notices on your Android phone.</p>
              <p className="mt-auto pt-10"><Link href="/download" className="inline-flex min-h-15 items-center rounded-full bg-white px-8 text-lg font-semibold text-slate-900 transition duration-300 hover:-translate-y-0.5 hover:bg-brand-100">Download the app</Link></p>
            </div>
            <div className="relative min-h-[420px]">
              <div className="absolute left-0 top-10 w-[clamp(170px,20vw,250px)] rounded-[34px] bg-slate-900 p-1.5 shadow-[0_40px_80px_-20px_rgb(10_95_224/0.9)] ring-1 ring-white/35 [transform:rotate(7deg)]"><Image src="/portal/student-home-phone.webp" alt="The SkillTek app on a phone, with sample data" width={390} height={844} className="h-auto w-full rounded-[28px]" /></div>
            </div>
          </div>
        </TiltCard>
      </div>
    </section>
  );
}
