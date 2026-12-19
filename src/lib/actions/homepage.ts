"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

const done = (error?: string) => { revalidatePath("/"); redirect(`/newsroom/homepage?${error ? "error=" + encodeURIComponent(error) : "ok=1"}`); };
const LAYOUTS = ["hero", "list", "grid"];

export async function saveSection(id: string, fd: FormData) {
  const layout = String(fd.get("layout"));
  const db = await supabaseServer();
  const { data, error } = await db.from("homepage_sections").update({
    heading: String(fd.get("heading") ?? "").trim().slice(0, 80) || "Untitled",
    layout: LAYOUTS.includes(layout) ? layout : "list",
    item_limit: Math.min(24, Math.max(1, Number(fd.get("item_limit")) || 5)),
    sort_order: Number(fd.get("sort_order")) || 0,
    mode: fd.get("mode") === "manual" ? "manual" : "auto",
    category_id: String(fd.get("category_id") ?? "") || null,
    is_enabled: fd.get("is_enabled") === "on",
  }).eq("id", id).select("id");
  done(error?.message ?? (data?.length ? undefined : "Not permitted"));
}

export async function createSection(fd: FormData) {
  const heading = String(fd.get("heading") ?? "").trim().slice(0, 80);
  if (heading.length < 2) done("Heading is too short");
  const db = await supabaseServer();
  const { error } = await db.from("homepage_sections").insert({
    key: "custom-" + Date.now().toString(36), heading, category_id: String(fd.get("category_id") ?? "") || null, sort_order: 100,
  });
  done(error?.message);
}

export async function addSectionItem(sectionId: string, fd: FormData) {
  const articleId = String(fd.get("article_id") ?? "");
  if (!articleId) done("Choose an article");
  const db = await supabaseServer();
  const { error } = await db.from("homepage_section_items").insert({ section_id: sectionId, article_id: articleId, sort_order: Number(fd.get("sort_order")) || 0 });
  done(error?.code === "23505" ? "Already in this section" : error?.message);
}

export async function removeSectionItem(sectionId: string, articleId: string) {
  const db = await supabaseServer();
  const { error } = await db.from("homepage_section_items").delete().eq("section_id", sectionId).eq("article_id", articleId);
  done(error?.message);
}
