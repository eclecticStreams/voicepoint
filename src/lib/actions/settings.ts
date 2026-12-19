"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { SECTIONS } from "@/lib/settings-config";
import { sniffImage } from "@/lib/image-sniff";

const back = (section: string, error?: string) => {
  revalidatePath("/", "layout");
  redirect(`/newsroom/settings/${section}?${error ? "error=" + encodeURIComponent(error) : "ok=1"}`);
};

export async function saveSettings(section: string, fd: FormData) {
  const cfg = SECTIONS[section];
  if (!cfg) redirect("/newsroom/console");
  const values: Record<string, string | number | boolean> = {};
  for (const f of cfg.fields) {
    if (f.type === "image") continue;
    const raw = fd.get(f.key);
    if (f.type === "bool") values[f.key] = raw === "on";
    else if (f.type === "number") {
      const n = Number(raw);
      if (!Number.isFinite(n) || n < (f.min ?? 0) || n > (f.max ?? 1000)) back(section, `${f.label}: enter a number between ${f.min} and ${f.max}`);
      values[f.key] = n;
    } else {
      const s = String(raw ?? "").trim();
      if (f.type === "select" && !f.options!.includes(s)) back(section, `${f.label}: choose from the list`);
      values[f.key] = s;
    }
  }
  const db = await supabaseServer();
  const { error } = await db.rpc("save_settings", { p_values: values });
  back(section, error?.message);
}

const IMAGE_KEYS = ["brand.logo_primary", "brand.favicon", "brand.share_image"];
export async function uploadBrandAsset(key: string, fd: FormData) {
  if (!IMAGE_KEYS.includes(key)) redirect("/newsroom/console");
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) back("brand", "Choose a file");
  if ((file as File).size > 2 * 1024 * 1024) back("brand", "File is larger than 2 MB");
  const bytes = new Uint8Array(await (file as File).arrayBuffer());
  const type = sniffImage(bytes, true);
  if (!type) back("brand", "Use a PNG, JPEG, WebP or a clean SVG file (SVGs containing scripts are refused)");
  const db = await supabaseServer();
  const path = `brand/${key.split(".")[1]}-${crypto.randomUUID()}.${type!.ext}`;
  const up = await db.storage.from("media").upload(path, bytes, { contentType: type!.mime, upsert: false });
  if (up.error) back("brand", "Upload not permitted");
  const url = db.storage.from("media").getPublicUrl(path).data.publicUrl;
  const { error } = await db.rpc("save_settings", { p_values: { [key]: url } });
  back("brand", error?.message);
}
