import { MakerPage, type Search } from "../maker-page";

export default async function CertificatesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return <MakerPage group="certificate" sp={await searchParams} />;
}
