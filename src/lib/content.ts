import { supabasePublic } from "./supabase/public";

export const ARTICLE_LIST =
  "id,headline,slug,summary,published_at,featured_image_url,category:categories!articles_primary_category_id_fkey(name,slug),author:profiles!articles_author_id_fkey(full_name,username)";

/** Every public query goes through here: published only, never future-dated. */
export function publishedArticles(select = ARTICLE_LIST) {
  return supabasePublic().from("articles").select(select)
    .eq("status", "published").lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false });
}

export const fmtDate = (iso: string | null, tz = "Africa/Lagos") =>
  iso ? new Date(iso).toLocaleDateString("en-NG", { timeZone: tz, day: "numeric", month: "long", year: "numeric" }) : "";

export { plainText, readingTime } from "./text";

/** Resolve one homepage section to articles: manual picks first, else latest (by category if set). */
export async function sectionArticles(s: any) {
  const db = supabasePublic();
  if (s.key === "most-read") {
    const { data: top } = await db.rpc("most_read", { p_days: 7, p_limit: s.item_limit });
    const ids = ((top ?? []) as any[]).map((r) => r.article_id);
    if (!ids.length) return [];
    const { data } = await publishedArticles().in("id", ids);
    const rows = (data ?? []) as any[];
    return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean);
  }
  if (s.mode === "manual") {
    const { data: items } = await db.from("homepage_section_items").select("article_id,sort_order")
      .eq("section_id", s.id).order("sort_order");
    const ids = (items ?? []).map((i) => i.article_id);
    if (ids.length) {
      const { data } = await publishedArticles().in("id", ids);
      const rows = (data ?? []) as any[];
      return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean).slice(0, s.item_limit);
    }
  }
  let q = publishedArticles().limit(s.item_limit);
  if (s.category_id) q = q.eq("primary_category_id", s.category_id);
  const { data } = await q;
  return (data ?? []) as any[];
}
