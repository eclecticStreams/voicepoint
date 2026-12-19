import Link from "next/link";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Inbox({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePermission("tips.view");
  const { status } = await searchParams;
  const db = await supabaseServer();
  let q = db.from("submissions").select("id,kind,subject,status,created_at").order("created_at", { ascending: false }).limit(50);
  q = status ? q.eq("status", status) : q.neq("status", "archived");
  const { data } = await q;
  return (
    <main style={{ padding: 24 }}>
      <h1>Inbox</h1>
      <nav style={{ display: "flex", gap: 10 }}>{["new", "assigned", "in_progress", "resolved", "archived"].map((s) => <Link key={s} href={`?status=${s}`}>{s.replace("_", " ")}</Link>)}</nav>
      {data?.length ? <ul>{data.map((s) => (
        <li key={s.id}><Link href={`/newsroom/inbox/${s.id}`}>{s.subject}</Link> · {s.kind.replace("_", " ")} · {s.status} · {new Date(s.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}</li>
      ))}</ul> : <p>Nothing in the inbox.</p>}
    </main>
  );
}
