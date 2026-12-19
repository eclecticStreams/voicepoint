"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { sniffImage } from "@/lib/image-sniff";

const MAX = 10 * 1024 * 1024;

export async function uploadMedia(fd: FormData) {
  const file = fd.get("file");
  const alt = String(fd.get("alt_text") ?? "").trim().slice(0, 300);
  if (!(file instanceof File) || !file.size) redirect("/newsroom/media?error=Choose+an+image");
  if (file.size > MAX) redirect("/newsroom/media?error=Image+is+larger+than+10+MB");
  if (!alt) redirect("/newsroom/media?error=Alternative+text+is+required");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes, false); // SVG refused: it can carry scripts
  if (!type) redirect("/newsroom/media?error=Only+JPEG,+PNG,+WebP+or+GIF+images+are+allowed");

  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const d = new Date();
  const path = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${type.ext}`;
  const up = await db.storage.from("media").upload(path, bytes, { contentType: type.mime, upsert: false });
  if (up.error) redirect("/newsroom/media?error=Upload+not+permitted");
  const { error } = await db.from("media_assets").insert({
    storage_path: path, mime_type: type.mime, size_bytes: file.size, alt_text: alt,
    caption: String(fd.get("caption") ?? "").slice(0, 300) || null,
    credit: String(fd.get("credit") ?? "").slice(0, 150) || null, uploaded_by: user.id,
  });
  if (error) { await db.storage.from("media").remove([path]); redirect("/newsroom/media?error=Could+not+save+image+record"); }
  revalidatePath("/newsroom/media");
  redirect("/newsroom/media?ok=1");
}

export async function updateMedia(id: string, fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.from("media_assets").update({
    alt_text: String(fd.get("alt_text") ?? "").slice(0, 300), caption: String(fd.get("caption") ?? "").slice(0, 300) || null,
    credit: String(fd.get("credit") ?? "").slice(0, 150) || null,
  }).eq("id", id);
  redirect(`/newsroom/media?${error ? "error=Not+permitted" : "ok=1"}`);
}

export async function archiveMedia(id: string) {
  const db = await supabaseServer();
  const { error } = await db.from("media_assets").update({ archived_at: new Date().toISOString() }).eq("id", id);
  redirect(`/newsroom/media?${error ? "error=Not+permitted" : "ok=1"}`);
}
