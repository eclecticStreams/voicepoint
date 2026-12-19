import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Audit({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePermission("audit.view");
  const q = ((await searchParams).q ?? "").trim().slice(0, 40).replace(/[%,()*\\]/g, "");
  const db = await supabaseServer();
  let query = db.from("activity_logs").select("id,action,resource_type,resource_id,before_value,after_value,result,created_at,actor:profiles(full_name)").order("created_at", { ascending: false }).limit(100);
  if (q) query = query.ilike("action", `${q}%`);
  const { data } = await query;
  return (
    <main style={{ padding: 24, maxWidth: 900 }}>
      <h1>Activity log</h1>
      <form style={{ display: "flex", gap: 6 }}><input name="q" defaultValue={q} placeholder="Filter by action, e.g. role or settings" /><button type="submit">Filter</button></form>
      {data?.length ? data.map((l: any) => (
        <details key={l.id} style={{ borderTop: "1px solid #ddd", padding: "6px 0" }}>
          <summary>{new Date(l.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })} · {l.actor?.full_name ?? "system"} · {l.action} · {l.result}</summary>
          <pre style={{ whiteSpace: "pre-wrap", overflowX: "auto" }}>{JSON.stringify({ resource: `${l.resource_type ?? ""} ${l.resource_id ?? ""}`, before: l.before_value, after: l.after_value }, null, 2)}</pre>
        </details>
      )) : <p>No activity recorded yet.</p>}
    </main>
  );
}
