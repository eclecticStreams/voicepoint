"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { parseYouTubeId } from "@/lib/youtube";

const done = (path: string, error?: string) => redirect(`${path}?${error ? "error=" + encodeURIComponent(error) : "ok=1"}`);

export async function addVideo(fd: FormData) {
  const id = parseYouTubeId(String(fd.get("url") ?? ""));
  if (!id) done("/newsroom/videos", "That is not a valid YouTube link");
  const title = String(fd.get("title") ?? "").trim().slice(0, 150);
  if (title.length < 3) done("/newsroom/videos", "Title is too short");
  const db = await supabaseServer();
  const { error } = await db.from("videos").insert({
    title, youtube_id: id, description: String(fd.get("description") ?? "").slice(0, 1000) || null,
    thumbnail_url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, category_id: String(fd.get("category_id") ?? "") || null,
    is_featured: fd.get("is_featured") === "on", published_at: new Date().toISOString(),
  });
  done("/newsroom/videos", error?.message);
}
export async function deleteVideo(id: string) {
  const db = await supabaseServer();
  const { error } = await db.from("videos").delete().eq("id", id);
  done("/newsroom/videos", error?.message);
}
export async function toggleFeatured(id: string, on: boolean) {
  const db = await supabaseServer();
  const { error } = await db.from("videos").update({ is_featured: on }).eq("id", id);
  done("/newsroom/videos", error?.message);
}

// ── Profile and team ──
const Profile = z.object({
  full_name: z.string().trim().min(2).max(100), username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/).or(z.literal("")),
  bio: z.string().trim().max(600), avatar_url: z.string().url().startsWith("https://").max(500).or(z.literal("")),
  website: z.string().url().startsWith("https://").max(300).or(z.literal("")), x: z.string().url().startsWith("https://").max(300).or(z.literal("")),
  linkedin: z.string().url().startsWith("https://").max(300).or(z.literal("")),
});
export async function updateMyProfile(fd: FormData) {
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const p = Profile.safeParse({ full_name: g("full_name"), username: g("username"), bio: g("bio"), avatar_url: g("avatar_url"), website: g("website"), x: g("x"), linkedin: g("linkedin") });
  if (!p.success) done("/newsroom/profile", "Check the form: username may use letters, numbers and underscores; links must start with https://");
  const v = p.data!;
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await db.from("profiles").update({
    full_name: v.full_name, username: v.username || null, bio: v.bio || null, avatar_url: v.avatar_url || null,
    social_links: { website: v.website, x: v.x, linkedin: v.linkedin },
  }).eq("id", user.id);
  done("/newsroom/profile", error?.code === "23505" ? "That username is taken" : error?.message);
}
export async function createPosition(fd: FormData) {
  const title = String(fd.get("title") ?? "").trim().slice(0, 80);
  const db = await supabaseServer();
  const { error } = title.length < 2 ? { error: { message: "Title is too short" } } : await db.from("team_positions").insert({ title });
  done("/newsroom/team", error?.message);
}
export async function createDepartment(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const db = await supabaseServer();
  const { error } = name.length < 2 ? { error: { message: "Name is too short" } } : await db.from("departments").insert({ name });
  done("/newsroom/team", error?.message);
}
export async function setUserPosition(userId: string, fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.from("profiles").update({
    position_id: String(fd.get("position_id") ?? "") || null, department_id: String(fd.get("department_id") ?? "") || null,
  }).eq("id", userId);
  done("/newsroom/team", error?.message);
}
export async function saveGaId(fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.rpc("save_ga_id", { p_id: String(fd.get("ga_id") ?? "").trim() });
  done("/newsroom/integrations", error?.message);
}
