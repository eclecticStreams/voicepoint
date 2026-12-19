import type { MetadataRoute } from "next";
import { supabasePublic } from "@/lib/supabase/public";
import { siteUrl } from "@/lib/settings";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = supabasePublic();
  const [{ data: arts }, { data: cats }] = await Promise.all([
    db.from("articles").select("slug,updated_at").eq("status", "published").lte("published_at", new Date().toISOString()).limit(5000),
    db.from("categories").select("slug").eq("is_visible", true).is("archived_at", null),
  ]);
  return [
    { url: siteUrl() },
    ...(cats ?? []).map((c) => ({ url: `${siteUrl()}/category/${c.slug}` })),
    ...(arts ?? []).map((a) => ({ url: `${siteUrl()}/article/${a.slug}`, lastModified: a.updated_at })),
  ];
}
