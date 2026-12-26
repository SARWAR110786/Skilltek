import { MakerPage, type Search } from "./maker-page";

export default async function CardsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return <MakerPage group="card" sp={await searchParams} />;
}
