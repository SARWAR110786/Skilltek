import { CopyGuard } from "@/components/copy-guard";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";
import { StructuredData } from "@/components/structured-data";
import { WhatsAppButton } from "@/components/whatsapp-button";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site no-copy flex min-h-screen flex-col bg-white text-slate-800">
      <StructuredData />
      <CopyGuard />
      <PublicNav />
      <main className="flex-1">{children}</main>
      <PublicFooter />
      <WhatsAppButton />
    </div>
  );
}
