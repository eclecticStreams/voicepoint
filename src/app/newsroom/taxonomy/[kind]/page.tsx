import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { createTerm, archiveTerm } from "@/lib/actions/taxonomy";

const META = { tags: ["Tags", "tags.manage"], article_types: ["Article types", "article_types.manage"] } as const;

export default async function Taxonomy({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<Record<string, string>> }) {
  const { kind } = await params;
  if (!(kind in META)) notFound();
  const k = kind as keyof typeof META;
  await requirePermission(META[k][1]);
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from(k).select("*").order("name");
  const off = (r: any) => (k === "tags" ? !!r.archived_at : !r.is_active);
  return (
    <main style={{ padding: 24 }}>
      <h1>{META[k][0]}</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Done.</p>}
      <form action={createTerm.bind(null, k)} style={{ display: "flex", gap: 8 }}>
        <input name="name" placeholder={`New ${META[k][0].toLowerCase()} name`} required /><button type="submit">Add</button>
      </form>
      <ul>{(data ?? []).map((r: any) => (
        <li key={r.id}>{r.name}{off(r) ? " (archived)" : ""}
          <form action={archiveTerm.bind(null, k, r.id, !off(r))} style={{ display: "inline", marginLeft: 8 }}>
            <button type="submit">{off(r) ? "Restore" : "Archive"}</button></form></li>
      ))}</ul>
      {!data?.length && <p>Nothing here yet.</p>}
    </main>
  );
}
