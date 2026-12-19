import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";

/** Server-side gate. RLS is still the real enforcement; this gives clean redirects and errors. */
export async function requirePermission(key: string, categoryId?: string) {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await db.rpc("has_permission", { p_key: key, p_category: categoryId ?? null });
  if (error || !data) redirect("/login?denied=1");
  return user;
}
