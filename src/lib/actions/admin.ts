"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requirePermission } from "@/lib/permissions";
import { siteUrl } from "@/lib/settings";

const done = (path: string, error?: string) => redirect(`${path}?${error ? "error=" + encodeURIComponent(error) : "ok=1"}`);
const keys = (fd: FormData) => fd.getAll("perm").map(String).filter((k) => /^[a-z_]+\.[a-z_]+$/.test(k)).slice(0, 100);

// ── Roles ──
export async function createRole(fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.rpc("create_role", { p_name: String(fd.get("name") ?? ""), p_desc: String(fd.get("description") ?? ""), p_keys: keys(fd) });
  done("/newsroom/roles", error?.code === "23505" ? "A role with that name already exists" : error?.message);
}
export async function updateRole(id: string, fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.rpc("set_role_permissions", { p_role: id, p_keys: keys(fd) });
  done("/newsroom/roles", error?.message);
}
export async function duplicateRole(id: string, fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.rpc("duplicate_role", { p_role: id, p_name: String(fd.get("name") ?? "") });
  done("/newsroom/roles", error?.message);
}
export async function setRoleActive(id: string, active: boolean) {
  const db = await supabaseServer();
  const { error } = await db.rpc("set_role_active", { p_role: id, p_active: active });
  done("/newsroom/roles", error?.message);
}

// ── Users ──
const Invite = z.object({ email: z.string().trim().toLowerCase().email().max(150), name: z.string().trim().min(2).max(100), role_id: z.string().uuid(), category_id: z.string().uuid().optional() });

export async function inviteUser(fd: FormData) {
  // The service-role client below bypasses RLS, so this check is the gate. Do not remove it.
  await requirePermission("users.invite");
  const p = Invite.safeParse({ email: fd.get("email"), name: fd.get("name"), role_id: fd.get("role_id"), category_id: fd.get("category_id") || undefined });
  if (!p.success) done("/newsroom/users", "Please check the name, email and role");
  const v = p.data!;
  const db = await supabaseServer();
  const can = await db.rpc("can_assign_role", { p_role: v.role_id });
  if (!can.data) done("/newsroom/users", "You cannot assign a role containing permissions you do not hold");
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(v.email, { data: { full_name: v.name }, redirectTo: `${siteUrl()}/auth/confirm?next=/auth/set-password` });
  if (error || !data.user) done("/newsroom/users", error?.message ?? "Could not send invitation");
  const uid = data!.user!.id;
  const prof = await admin.from("profiles").insert({ id: uid, full_name: v.name, email: v.email, status: "invited" });
  if (prof.error) done("/newsroom/users", "Invitation sent, but the profile could not be saved: " + prof.error.message);
  const { error: re } = await db.from("user_roles").insert({ user_id: uid, role_id: v.role_id, category_id: v.category_id ?? null });
  revalidatePath("/newsroom/users");
  done("/newsroom/users", re ? "Invited, but the role was not assigned: " + re.message : undefined);
}
export async function assignRole(userId: string, fd: FormData) {
  const db = await supabaseServer();
  const { error } = await db.from("user_roles").insert({ user_id: userId, role_id: String(fd.get("role_id")), category_id: String(fd.get("category_id") ?? "") || null });
  done("/newsroom/users", error?.code === "23505" ? "User already has that role" : error?.message);
}
export async function removeRole(assignmentId: string) {
  const db = await supabaseServer();
  const { error, count } = await db.from("user_roles").delete({ count: "exact" }).eq("id", assignmentId);
  done("/newsroom/users", error?.message ?? (count ? undefined : "Not permitted"));
}
export async function setUserStatus(userId: string, status: "active" | "suspended" | "deactivated") {
  const db = await supabaseServer();
  const { error } = await db.rpc("set_user_status", { p_id: userId, p_status: status });
  done("/newsroom/users", error?.message);
}

// ── Accepting an invitation / recovery ──
export async function setPassword(fd: FormData) {
  const pw = String(fd.get("password") ?? "");
  if (pw.length < 12 || pw !== String(fd.get("confirm") ?? "")) redirect("/auth/set-password?error=1");
  const db = await supabaseServer();
  const { error } = await db.auth.updateUser({ password: pw });
  if (error) redirect("/auth/set-password?error=2");
  await db.rpc("activate_my_profile");
  redirect("/newsroom");
}
