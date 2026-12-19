import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { setSubmissionStatus, addNote, assignToMe } from "@/lib/actions/submissions";

export default async function Submission({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requirePermission("tips.view");
  const { id } = await params; const sp = await searchParams;
  const db = await supabaseServer();
  const { data: s } = await db.from("submissions").select("*").eq("id", id).maybeSingle();
  if (!s) notFound();
  return (
    <main style={{ padding: 24, maxWidth: 720 }}>
      <h1>{s.subject}</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved.</p>}
      <p><strong>{s.kind.replace("_", " ")}</strong> · {s.status} · from {s.name || "anonymous"} {s.email && `<${s.email}>`} {s.phone} {s.location && `· ${s.location}`}</p>
      <p style={{ whiteSpace: "pre-wrap" }}>{s.message}</p>
      {s.links?.length ? <ul>{s.links.map((l: string) => <li key={l}>{l}</li>)}</ul> : null}
      <form action={setSubmissionStatus.bind(null, id)}>
        <select name="status" defaultValue={s.status}>{["new", "assigned", "in_progress", "resolved", "archived"].map((x) => <option key={x} value={x}>{x.replace("_", " ")}</option>)}</select>
        <button type="submit">Update status</button>
      </form>
      <form action={assignToMe.bind(null, id)}><button type="submit">Assign to me</button></form>
      <h2>Private notes</h2>
      <ul>{(s.internal_notes as any[]).map((n, i) => <li key={i}>{new Date(n.at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}: {n.note}</li>)}</ul>
      <form action={addNote.bind(null, id)} style={{ display: "grid", gap: 6 }}><textarea name="note" rows={3} required /><button type="submit">Add note</button></form>
    </main>
  );
}
