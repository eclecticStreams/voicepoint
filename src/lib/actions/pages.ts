"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";

export async function createPage(fd: FormData) {
  const db = await supabaseServer();
  const { data, error } = await db.rpc("create_page", {
    p_title: String(fd.get("title") ?? ""), p_slug: String(fd.get("slug") ?? "").toLowerCase().trim(), p_kind: String(fd.get("kind") ?? "static"),
  });
  if (error) redirect(`/newsroom/pages?error=${encodeURIComponent(error.code === "23505" ? "That address is already used" : error.message)}`);
  redirect(`/newsroom/pages/${data}`);
}

export async function savePage(id: string, fd: FormData) {
  let body: unknown;
  try { body = JSON.parse(String(fd.get("body") ?? "{}")); } catch { redirect(`/newsroom/pages/${id}?error=Invalid+content`); }
  const db = await supabaseServer();
  const { error } = await db.rpc("save_page", {
    p_id: id, p_title: String(fd.get("title") ?? ""), p_body: body, p_status: String(fd.get("status")),
    p_effective: String(fd.get("effective_date") ?? "") || null,
    p_seo_title: String(fd.get("seo_title") ?? ""), p_seo_desc: String(fd.get("seo_description") ?? ""),
  });
  revalidatePath("/page/[slug]", "page");
  revalidatePath("/", "layout");
  redirect(`/newsroom/pages/${id}?${error ? "error=" + encodeURIComponent(error.message) : "ok=1"}`);
}
