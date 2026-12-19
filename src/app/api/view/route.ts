import { supabaseAdmin } from "@/lib/supabase/admin";
import { allow } from "@/lib/ratelimit";

// Counts one read per visitor per article per hour. Stores no personal data.
export async function POST(req: Request) {
  const id = String(((await req.json().catch(() => ({}))) as { id?: string }).id ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 400 });
  if (await allow(`view:${id}`, 1, 3600)) await supabaseAdmin().rpc("record_view", { p_article: id });
  return new Response(null, { status: 204 });
}
