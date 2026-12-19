import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { saveSection, createSection, addSectionItem, removeSectionItem } from "@/lib/actions/homepage";

export default async function HomepageManager({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("homepage.view");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: sections }, { data: items }, { data: cats }, { data: pubs }] = await Promise.all([
    db.from("homepage_sections").select("*").order("sort_order"),
    db.from("homepage_section_items").select("section_id,article_id,sort_order,article:articles(headline)").order("sort_order"),
    db.from("categories").select("id,name").order("name"),
    db.from("articles").select("id,headline").eq("status", "published").order("published_at", { ascending: false }).limit(60),
  ]);
  const catSel = (def: string | null) => (
    <select name="category_id" defaultValue={def ?? ""}><option value="">All categories</option>{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
  );
  return (
    <main style={{ padding: 24, maxWidth: 760 }}>
      <h1>Homepage manager</h1>
      <p><small>Changes go live on the public site within about a minute. There is no draft preview yet.</small></p>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved.</p>}
      <details><summary>Add a section</summary>
        <form action={createSection} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          <input name="heading" placeholder="Section heading" required />{catSel(null)}<button type="submit">Add</button>
        </form>
      </details>
      {(sections ?? []).map((s) => {
        const mine = (items ?? []).filter((i: any) => i.section_id === s.id) as any[];
        return (
          <details key={s.id} style={{ borderTop: "1px solid #ddd", padding: "8px 0" }}>
            <summary>{s.heading} {!s.is_enabled && "(hidden)"} · {s.mode}</summary>
            <form action={saveSection.bind(null, s.id)} style={{ display: "grid", gap: 6, maxWidth: 420 }}>
              <input name="heading" defaultValue={s.heading} required />
              <select name="layout" defaultValue={s.layout}><option value="hero">Hero (one big story)</option><option value="list">List</option><option value="grid">Grid</option></select>
              <label>Stories shown <input name="item_limit" type="number" min={1} max={24} defaultValue={s.item_limit} /></label>
              <label>Order <input name="sort_order" type="number" defaultValue={s.sort_order} /></label>
              <select name="mode" defaultValue={s.mode}><option value="auto">Automatic (latest)</option><option value="manual">Hand-picked</option></select>
              {catSel(s.category_id)}
              <label><input type="checkbox" name="is_enabled" defaultChecked={s.is_enabled} /> Show on homepage</label>
              <button type="submit">Save section</button>
            </form>
            {s.mode === "manual" && (
              <>
                <h3>Hand-picked stories</h3>
                <ul>{mine.map((i) => (
                  <li key={i.article_id}>{i.sort_order}. {i.article?.headline}
                    <form action={removeSectionItem.bind(null, s.id, i.article_id)} style={{ display: "inline", marginLeft: 8 }}><button type="submit">Remove</button></form></li>
                ))}</ul>
                <form action={addSectionItem.bind(null, s.id)} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <select name="article_id" defaultValue=""><option value="" disabled>Choose a published story</option>{(pubs ?? []).map((a) => <option key={a.id} value={a.id}>{a.headline}</option>)}</select>
                  <input name="sort_order" type="number" placeholder="Position" style={{ width: 90 }} /><button type="submit">Add</button>
                </form>
              </>
            )}
          </details>
        );
      })}
    </main>
  );
}
