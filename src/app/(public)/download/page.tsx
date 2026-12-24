import { InstallApp } from "@/components/install-app";

export const metadata = {
  title: "SkillTek App for Android: Classes, Results and Fees",
  description:
    "Download the SkillTek Institute app for Android. See classes, assignments, results, fees and notices on your phone.",
  alternates: { canonical: "/download" },
  openGraph: { title: "SkillTek App for Android: Classes, Results and Fees", description: "Download the SkillTek Institute app for Android. See classes, assignments, results, fees and notices on your phone.", url: "/download", siteName: "TheSkillTek.com", type: "website" as const, images: ["/og-image.jpg"] },
};

const STEPS = [
  { title: "Open this page on your phone", text: "Use Chrome on an Android phone." },
  { title: "Tap install", text: "Or open the Chrome menu and choose Install app." },
  { title: "Open it from your home screen", text: "The SkillTek icon sits with your other apps." },
];

export default function DownloadPage() {
  return (
    <div>
      <section className="sky-band on-dark overflow-hidden pt-12 text-white lg:pt-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 grid gap-14 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
          <div className="lg:pb-24 lg:pt-10">
            <h1 className="text-[clamp(42px,5.8vw,82px)] leading-[1.02]">SkillTek on your phone</h1>
            <p className="mt-8 max-w-xl text-xl leading-relaxed">Classes, results, fees and notices in one app. You sign in with your student login.</p>
            <div className="mt-8"><InstallApp /></div>
            <p className="mt-5 text-lg">About 1.6 MB. For Android 7.0 and newer. If you have the old SkillTek app, remove it first.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/portal/student-home-phone.webp" alt="The student portal on a phone, with sample data" width={780} height={1688} className="mx-auto -mb-24 h-auto w-full max-w-80 self-end rounded-[44px] ring-[10px] ring-slate-950 lg:-mb-40 lg:max-w-96" />
        </div>
      </section>
      <section className="mx-auto max-w-[1280px] px-5 sm:px-8 py-16 lg:py-24" aria-labelledby="install-h">
        <h2 id="install-h" className="text-[clamp(30px,3.2vw,42px)] text-slate-900">How to install</h2>
        <ol className="mt-10 grid gap-8 lg:mt-16 lg:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t border-slate-900 pt-5">
              <span className="font-display text-2xl font-semibold text-brand-600">{i + 1}</span>
              <h3 className="mt-2 text-2xl font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-lg text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
