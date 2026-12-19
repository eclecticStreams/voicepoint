import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { supabasePublic } from "@/lib/supabase/public";
import { publishedArticles } from "@/lib/content";
import ArticleCard from "@/components/ArticleCard";

export const revalidate = 60;
const PAGE = 12;

async function cat(slug: string) {
  const { data } = await supabasePublic().from("categories").select("*").eq("slug", slug).maybeSingle();
  return data;
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = await cat((await params).slug);
  return c ? { title: c.seo_title || c.name, description: c.seo_description || c.description || undefined } : {};
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const c = await cat((await params).slug);
  if (!c) notFound();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { data } = await publishedArticles().eq("primary_category_id", c.id).range((page - 1) * PAGE, page * PAGE);
  const rows = (data ?? []) as any[];
  return (
    <>
      <h1>{c.name}</h1>
      {c.description && <p>{c.description}</p>}
      {rows.length ? rows.slice(0, PAGE).map((a) => <ArticleCard key={a.id} a={a} />) : <p>No stories in this category yet.</p>}
      <nav style={{ display: "flex", gap: 16 }}>
        {page > 1 && <Link href={`?page=${page - 1}`}>← Newer</Link>}
        {rows.length > PAGE && <Link href={`?page=${page + 1}`}>Older →</Link>}
      </nav>
    </>
  );
}
