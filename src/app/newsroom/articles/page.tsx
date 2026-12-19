import Link from "next/link";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Articles({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePermission("articles.view");
  const { status } = await searchParams;
  const db = await supabaseServer();
  let q = db.from("articles").select("id,headline,status,updated_at").order("updated_at", { ascending: false }).limit(50);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const tabs = ["draft", "submitted", "in_review", "revision_requested", "approved", "scheduled", "published", "archived", "withdrawn"];
  return (
    <main style={{ padding: 24 }}>
      <h1>Articles</h1>
      <p><Link href="/newsroom/articles/new">New article</Link></p>
      <nav style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <Link href="/newsroom/articles">All</Link>
        {tabs.map((t) => <Link key={t} href={`?status=${t}`}>{t.replace("_", " ")}</Link>)}
      </nav>
      {data?.length ? (
        <ul>{data.map((a) => (
          <li key={a.id}><Link href={`/newsroom/articles/${a.id}`}>{a.headline || "(untitled)"}</Link> · {a.status}</li>
        ))}</ul>
      ) : <p>No articles here yet.</p>}
    </main>
  );
}
