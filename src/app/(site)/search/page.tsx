import { publishedArticles } from "@/lib/content";
import ArticleCard from "@/components/ArticleCard";

export const metadata = { title: "Search" };

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80).replace(/[%,()*\\]/g, " ");
  let rows: any[] = [];
  if (q.length >= 2) {
    const { data } = await publishedArticles().or(`headline.ilike.%${q}%,summary.ilike.%${q}%`).limit(30);
    rows = (data ?? []) as any[];
  }
  return (
    <>
      <h1>Search</h1>
      <form action="/search" role="search" style={{ display: "flex", gap: 8 }}>
        <input name="q" defaultValue={q} placeholder="Search stories" aria-label="Search" style={{ flex: 1 }} />
        <button type="submit">Search</button>
      </form>
      {q.length >= 2 && (rows.length ? rows.map((a) => <ArticleCard key={a.id} a={a} />) : <p>No results for “{q}”.</p>)}
    </>
  );
}
