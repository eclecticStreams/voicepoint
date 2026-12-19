"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

const done = (error?: string) => { revalidatePath("/", "layout"); redirect(`/newsroom/navigation?${error ? "error=" + encodeURIComponent(error) : "ok=1"}`); };
const SAFE_URL = /^(https:\/\/\S+|\/\S*|mailto:\S+)$/;

export async function createMenu(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (name.length < 2) done("Name is too short");
  const db = await supabaseServer();
  const { error } = await db.from("navigation_menus").insert({ name, key });
  done(error?.code === "23505" ? "A menu with that name exists" : error?.message);
}

export async function addNavItem(menuId: string, fd: FormData) {
  const label = String(fd.get("label") ?? "").trim().slice(0, 60);
  if (!label) done("Label is required");
  const kind = String(fd.get("kind"));
  const row: Record<string, unknown> = { menu_id: menuId, label, sort_order: Number(fd.get("sort_order")) || 0 };
  if (kind === "url") {
    const url = String(fd.get("url") ?? "").trim();
    if (!SAFE_URL.test(url)) done("Link must start with https://, / or mailto:");
    row.url = url;
  } else if (kind === "category") row.category_id = String(fd.get("category_id") || "") || null;
  else if (kind === "page") row.page_id = String(fd.get("page_id") || "") || null;
  else done("Choose a link type");
  if (kind !== "url" && !row.category_id && !row.page_id) done("Choose what to link to");
  const db = await supabaseServer();
  const parent = String(fd.get("parent_id") ?? "");
  if (parent) {
    const { data: p } = await db.from("navigation_items").select("menu_id,parent_id").eq("id", parent).maybeSingle();
    if (!p || p.menu_id !== menuId || p.parent_id) done("Dropdowns can only be one level deep, inside the same menu");
    row.parent_id = parent;
  }
  const { error } = await db.from("navigation_items").insert(row);
  done(error?.message);
}

export async function updateNavItem(id: string, fd: FormData) {
  const db = await supabaseServer();
  const { data, error } = await db.from("navigation_items").update({
    label: String(fd.get("label") ?? "").trim().slice(0, 60), sort_order: Number(fd.get("sort_order")) || 0, is_enabled: fd.get("is_enabled") === "on",
  }).eq("id", id).select("id");
  done(error?.message ?? (data?.length ? undefined : "Not permitted"));
}

export async function deleteNavItem(id: string) {
  const db = await supabaseServer();
  const { error } = await db.from("navigation_items").delete().eq("id", id);
  done(error?.message);
}
