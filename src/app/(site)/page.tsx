import Link from "next/link";
import { supabasePublic } from "@/lib/supabase/public";
import { sectionArticles } from "@/lib/content";
import ArticleCard from "@/components/ArticleCard";

export const revalidate = 60;

export default async function Home() {
  const db = supabasePublic();
  const { data: sections } = await db.from("homepage_sections").select("*").eq("is_enabled", true).order("sort_order");
  const filled = await Promise.all((sections ?? []).map(async (s) => {
    if (s.key === "videos") {
      const { data } = await db.from("videos").select("id,title,thumbnail_url").lte("published_at", new Date().toISOString())
        .order("is_featured", { ascending: false }).order("published_at", { ascending: false }).limit(s.item_limit);
      return { s, items: data ?? [], videos: true };
    }
    return { s, items: await sectionArticles(s), videos: false };
  }));
  const shown = filled.filter((f) => f.items.length);
  if (!shown.length) return <p>No stories have been published yet.</p>;
  return (
    <>
      {shown.map(({ s, items, videos }) => (
        <section key={s.id} aria-labelledby={`h-${s.key}`} style={{ marginBottom: 32 }}>
          {s.key !== "lead" && <h2 id={`h-${s.key}`} style={{ borderBottom: "2px solid var(--brand)" }}>
            {videos ? <Link href="/videos">{s.heading}</Link> : s.heading}</h2>}
          {videos ? (
            <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))" }}>
              {(items as any[]).map((v) => (
                <Link key={v.id} href={`/videos/${v.id}`} style={{ textDecoration: "none" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {v.thumbnail_url && <img src={v.thumbnail_url} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover" }} />}<div>{v.title}</div>
                </Link>
              ))}
            </div>
          ) : s.layout === "hero" ? <ArticleCard a={items[0]} big />
            : <div style={{ display: "grid", gap: 16, gridTemplateColumns: s.layout === "grid" ? "repeat(auto-fill,minmax(220px,1fr))" : "1fr" }}>
                {(items as any[]).map((a) => <ArticleCard key={a.id} a={a} />)}</div>}
        </section>
      ))}
    </>
  );
}
