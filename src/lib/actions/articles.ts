"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";

const ArticleInput = z.object({
  headline: z.string().trim().min(3).max(200),
  summary: z.string().trim().max(500).optional(),
  primary_category_id: z.string().uuid(),
  article_type_id: z.string().uuid(),
  body: z.string().min(2),
  featured_image_url: z.string().url().startsWith("https://").max(500).optional(),
  image_caption: z.string().trim().max(300).optional(),
  image_credit: z.string().trim().max(150).optional(),
});

async function syncTags(db: Awaited<ReturnType<typeof supabaseServer>>, articleId: string, fd: FormData) {
  const ids = fd.getAll("tag_ids").map(String).filter((v) => /^[0-9a-f-]{36}$/.test(v)).slice(0, 15);
  await db.from("article_tags").delete().eq("article_id", articleId);
  if (ids.length) await db.from("article_tags").insert(ids.map((tag_id) => ({ article_id: articleId, tag_id })));
}

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").slice(0, 80);

function parse(fd: FormData) {
  return ArticleInput.safeParse({
    headline: fd.get("headline"), summary: fd.get("summary") || undefined,
    primary_category_id: fd.get("primary_category_id"), article_type_id: fd.get("article_type_id"),
    body: fd.get("body") || "{}",
    featured_image_url: fd.get("featured_image_url") || undefined,
    image_caption: fd.get("image_caption") || undefined, image_credit: fd.get("image_credit") || undefined,
  });
}

export async function createArticle(fd: FormData) {
  const p = parse(fd);
  if (!p.success) redirect("/newsroom/articles/new?error=invalid");
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await db.from("articles").insert({
    ...p.data, body: JSON.parse(p.data.body), slug: `${slugify(p.data.headline)}-${Date.now().toString(36)}`,
    created_by: user.id, author_id: user.id,
  }).select("id").single();
  if (error || !data) redirect("/newsroom/articles/new?error=denied");
  await syncTags(db, data.id, fd);
  redirect(`/newsroom/articles/${data.id}`);
}

export async function saveArticle(id: string, fd: FormData) {
  const p = parse(fd);
  if (!p.success) redirect(`/newsroom/articles/${id}?error=invalid`);
  const db = await supabaseServer();
  const { error } = await db.from("articles").update({
    headline: p.data.headline, summary: p.data.summary ?? null,
    primary_category_id: p.data.primary_category_id, article_type_id: p.data.article_type_id,
    body: JSON.parse(p.data.body), featured_image_url: p.data.featured_image_url ?? null,
    image_caption: p.data.image_caption ?? null, image_credit: p.data.image_credit ?? null,
  }).eq("id", id);
  if (error) redirect(`/newsroom/articles/${id}?error=denied`);
  await syncTags(db, id, fd);
  revalidatePath(`/newsroom/articles/${id}`);
  redirect(`/newsroom/articles/${id}?saved=1`);
}

export async function transitionArticle(id: string, to: string, fd: FormData) {
  const db = await supabaseServer();
  const schedule = fd.get("schedule_at") ? new Date(String(fd.get("schedule_at"))).toISOString() : null;
  const { error } = await db.rpc("transition_article", {
    p_article: id, p_to: to, p_comment: String(fd.get("comment") ?? "") || null, p_schedule_at: schedule,
  });
  if (error) redirect(`/newsroom/articles/${id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/newsroom/articles");
  redirect(`/newsroom/articles/${id}?moved=${to}`);
}

export async function autosaveArticle(id: string, fd: FormData): Promise<{ ok: boolean }> {
  const headline = String(fd.get("headline") ?? "").trim().slice(0, 200);
  let body: unknown;
  try { body = JSON.parse(String(fd.get("body") ?? "")); } catch { return { ok: false }; }
  if (!headline || typeof body !== "object" || body === null) return { ok: false };
  const db = await supabaseServer();
  const { data, error } = await db.from("articles").update({
    headline, summary: String(fd.get("summary") ?? "").slice(0, 500) || null, body,
  }).eq("id", id).select("id");
  return { ok: !error && !!data?.length };
}
