import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { createCategory, updateCategory, toggleArchiveCategory, deleteCategory } from "@/lib/actions/taxonomy";

export default async function Categories({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("categories.view");
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: cats } = await db.from("categories").select("*").order("sort_order");
  const list = cats ?? [];
  return (
    <main style={{ padding: 24 }}>
      <h1>Categories</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Done.</p>}
      <form action={createCategory} style={{ display: "grid", gap: 8, maxWidth: 420 }}>
        <input name="name" placeholder="New category name" required />
        <input name="description" placeholder="Description" />
        <select name="parent_id" defaultValue=""><option value="">No parent (top level)</option>
          {list.filter((c) => !c.parent_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button type="submit">Add category</button>
      </form>
      {list.map((c) => (
        <details key={c.id} style={{ borderTop: "1px solid #ddd", padding: "8px 0" }}>
          <summary>{c.parent_id ? "↳ " : ""}{c.name}{c.archived_at ? " (archived)" : ""}{!c.is_visible ? " (hidden)" : ""}</summary>
          <form action={updateCategory.bind(null, c.id)} style={{ display: "grid", gap: 6, maxWidth: 420 }}>
            <input name="name" defaultValue={c.name} required />
            <input name="description" defaultValue={c.description ?? ""} placeholder="Description" />
            <input name="seo_title" defaultValue={c.seo_title ?? ""} placeholder="SEO title (max 70)" />
            <input name="seo_description" defaultValue={c.seo_description ?? ""} placeholder="SEO description (max 160)" />
            <input name="sort_order" type="number" defaultValue={c.sort_order} aria-label="Order" />
            <label><input type="checkbox" name="is_visible" defaultChecked={c.is_visible} /> Visible on site</label>
            <button type="submit">Save</button>
          </form>
          <form action={toggleArchiveCategory.bind(null, c.id, !c.archived_at)}><button type="submit">{c.archived_at ? "Restore" : "Archive"}</button></form>
          <form action={deleteCategory.bind(null, c.id)} style={{ marginTop: 6 }}>
            <select name="reassign" defaultValue=""><option value="">Move its articles to…</option>
              {list.filter((o) => o.id !== c.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
            <button type="submit">Delete</button>
          </form>
        </details>
      ))}
    </main>
  );
}
