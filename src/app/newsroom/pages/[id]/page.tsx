import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { savePage } from "@/lib/actions/pages";
import RichEditor from "@/components/RichEditor";

export default async function EditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requirePermission("settings.edit_legal");
  const { id } = await params; const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: p }, { data: versions }] = await Promise.all([
    db.from("pages").select("*").eq("id", id).maybeSingle(),
    db.from("page_versions").select("id,created_at,editor:profiles(full_name)").eq("page_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (!p) notFound();
  return (
    <main style={{ padding: 24, maxWidth: 720 }}>
      <h1>{p.title}</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved. Previous version kept.</p>}
      <form action={savePage.bind(null, id)} style={{ display: "grid", gap: 10 }}>
        <input name="title" defaultValue={p.title} required />
        <select name="status" defaultValue={p.status}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select>
        <label>Effective date <input type="date" name="effective_date" defaultValue={p.effective_date ?? ""} /></label>
        <input name="seo_title" defaultValue={p.seo_title ?? ""} placeholder="SEO title (max 70)" maxLength={70} />
        <input name="seo_description" defaultValue={p.seo_description ?? ""} placeholder="SEO description (max 160)" maxLength={160} />
        <RichEditor initial={p.body} />
        <button type="submit">Save page</button>
      </form>
      <p><small>Public address: /page/{p.slug}</small></p>
      <h2>Earlier versions</h2>
      {versions?.length ? <ul>{versions.map((v: any) => <li key={v.id}>{new Date(v.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })} · {v.editor?.full_name ?? "unknown"}</li>)}</ul> : <p>No earlier versions yet.</p>}
    </main>
  );
}
