"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { supabasePublic } from "@/lib/supabase/public";
import { supabaseServer } from "@/lib/supabase/server";
import { allow } from "@/lib/ratelimit";

const KINDS = ["news_tip", "general", "press_release", "advertising", "partnership", "correction", "complaint"] as const;
const Schema = z.object({
  kind: z.enum(KINDS),
  name: z.string().trim().max(100).optional(),
  email: z.string().trim().email().max(150).optional(),
  phone: z.string().trim().max(30).optional(),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(5000),
  location: z.string().trim().max(150).optional(),
});

export async function submitContact(fd: FormData) {
  if (fd.get("website")) redirect("/contact?sent=1"); // honeypot: bots fill hidden fields; pretend success
  if (!(await allow("contact", 5, 3600))) redirect("/contact?error=rate");
  if (fd.get("consent") !== "on") redirect("/contact?error=consent");
  const g = (k: string) => String(fd.get(k) ?? "").trim() || undefined;
  const p = Schema.safeParse({ kind: g("kind"), name: g("name"), email: g("email"), phone: g("phone"), subject: g("subject"), message: g("message"), location: g("location") });
  if (!p.success) redirect("/contact?error=invalid");
  const links = String(fd.get("links") ?? "").split(/\s+/).filter((l) => /^https?:\/\/\S{3,300}$/.test(l)).slice(0, 5);
  const { error } = await supabasePublic().from("submissions").insert({ ...p.data, links: links.length ? links : null, consent: true });
  if (error) redirect("/contact?error=failed");
  redirect("/contact?sent=1");
}

export async function setSubmissionStatus(id: string, fd: FormData) {
  const status = String(fd.get("status"));
  if (!["new", "assigned", "in_progress", "resolved", "archived"].includes(status)) redirect("/newsroom/inbox");
  const db = await supabaseServer();
  const { error } = await db.from("submissions").update({ status }).eq("id", id);
  redirect(`/newsroom/inbox/${id}?${error ? "error=Not+permitted" : "ok=1"}`);
}
export async function addNote(id: string, fd: FormData) {
  const note = String(fd.get("note") ?? "").trim();
  const db = await supabaseServer();
  const { error } = note ? await db.rpc("add_submission_note", { p_id: id, p_note: note }) : { error: null };
  redirect(`/newsroom/inbox/${id}?${error ? "error=Not+permitted" : "ok=1"}`);
}
export async function assignToMe(id: string) {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  const { error } = await db.rpc("assign_submission", { p_id: id, p_to: user?.id });
  redirect(`/newsroom/inbox/${id}?${error ? "error=Not+permitted" : "ok=1"}`);
}
