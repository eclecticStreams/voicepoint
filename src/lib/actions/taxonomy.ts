"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").slice(0, 60);
const back = (path: string, ok: boolean, msg = "Not permitted") => redirect(`${path}?${ok ? "ok=1" : "error=" + encodeURIComponent(msg)}`);

export async function createCategory(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  if (name.length < 2) back("/newsroom/categories", false, "Name is too short");
  const parent = String(fd.get("parent_id") ?? "") || null;
  const db = await supabaseServer();
  const { error } = await db.from("categories").insert({ name, slug: slugify(name), parent_id: parent, description: String(fd.get("description") ?? "").slice(0, 500) || null });
  back("/newsroom/categories", !error, error?.code === "23505" ? "A category with that name already exists" : undefined);
}

export async function updateCategory(id: string, fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.from("categories").update({
    name: String(fd.get("name") ?? "").trim().slice(0, 80), description: String(fd.get("description") ?? "").slice(0, 500) || null,
    seo_title: String(fd.get("seo_title") ?? "").slice(0, 70) || null, seo_description: String(fd.get("seo_description") ?? "").slice(0, 160) || null,
    is_visible: fd.get("is_visible") === "on", sort_order: Number(fd.get("sort_order")) || 0,
  }).eq("id", id);
  back("/newsroom/categories", !error);
}

export async function toggleArchiveCategory(id: string, archive: boolean) {
  const db = await supabaseServer();
  const { error } = await db.from("categories").update({ archived_at: archive ? new Date().toISOString() : null }).eq("id", id);
  back("/newsroom/categories", !error);
}

export async function deleteCategory(id: string, fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.rpc("delete_category", { p_id: id, p_reassign: String(fd.get("reassign") ?? "") || null });
  back("/newsroom/categories", !error, error?.message);
}

const KINDS = {
  tags: { perm: "tags.manage", archive: (on: boolean) => ({ archived_at: on ? new Date().toISOString() : null }) },
  article_types: { perm: "article_types.manage", archive: (on: boolean) => ({ is_active: !on }) },
} as const;
type Kind = keyof typeof KINDS;

export async function createTerm(kind: Kind, fd: FormData) {
  if (!(kind in KINDS)) redirect("/newsroom");
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  const path = `/newsroom/taxonomy/${kind}`;
  if (name.length < 2) back(path, false, "Name is too short");
  const db = await supabaseServer();
  const { error } = await db.from(kind).insert({ name, slug: slugify(name) });
  back(path, !error, error?.code === "23505" ? "That name already exists" : undefined);
}

export async function archiveTerm(kind: Kind, id: string, archive: boolean) {
  if (!(kind in KINDS)) redirect("/newsroom");
  const db = await supabaseServer();
  const { error } = await db.from(kind).update(KINDS[kind].archive(archive)).eq("id", id);
  back(`/newsroom/taxonomy/${kind}`, !error);
}
