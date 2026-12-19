import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { createMenu, addNavItem, updateNavItem, deleteNavItem } from "@/lib/actions/navigation";

export default async function Navigation({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("settings.edit_navigation");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: menus }, { data: items }, { data: cats }, { data: pages }] = await Promise.all([
    db.from("navigation_menus").select("id,name,key").order("name"),
    db.from("navigation_items").select("*, category:categories(name), page:pages(title)").order("sort_order"),
    db.from("categories").select("id,name").order("name"),
    db.from("pages").select("id,title").order("title"),
  ]);
  return (
    <main style={{ padding: 24, maxWidth: 760 }}>
      <h1>Menus</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved.</p>}
      <form action={createMenu} style={{ display: "flex", gap: 6 }}><input name="name" placeholder="New menu name" required /><button type="submit">Create menu</button></form>
      {(menus ?? []).map((m) => {
        const mine = (items ?? []).filter((i: any) => i.menu_id === m.id) as any[];
        const tops = mine.filter((i) => !i.parent_id);
        return (
          <details key={m.id} open style={{ borderTop: "1px solid #ddd", padding: "8px 0" }}>
            <summary>{m.name} ({m.key})</summary>
            {mine.map((i) => (
              <div key={i.id} style={{ marginLeft: i.parent_id ? 24 : 0, display: "flex", flexWrap: "wrap", gap: 6, margin: "6px 0" }}>
                <form action={updateNavItem.bind(null, i.id)} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <input name="label" defaultValue={i.label} aria-label="Label" />
                  <input name="sort_order" type="number" defaultValue={i.sort_order} aria-label="Order" style={{ width: 70 }} />
                  <label><input type="checkbox" name="is_enabled" defaultChecked={i.is_enabled} /> On</label>
                  <small>{i.url ?? (i.category ? `category: ${i.category.name}` : i.page ? `page: ${i.page.title}` : "")}</small>
                  <button type="submit">Save</button>
                </form>
                <form action={deleteNavItem.bind(null, i.id)}><button type="submit">Delete</button></form>
              </div>
            ))}
            <form action={addNavItem.bind(null, m.id)} style={{ display: "grid", gap: 6, maxWidth: 420, marginTop: 10 }}>
              <strong>Add item</strong>
              <input name="label" placeholder="Label" required />
              <select name="kind" defaultValue="category"><option value="category">Category</option><option value="page">Page</option><option value="url">Web address</option></select>
              <select name="category_id" defaultValue=""><option value="">Category…</option>{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <select name="page_id" defaultValue=""><option value="">Page…</option>{(pages ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
              <input name="url" placeholder="https://… or /path (for Web address)" />
              <select name="parent_id" defaultValue=""><option value="">Top level</option>{tops.map((t) => <option key={t.id} value={t.id}>Under: {t.label}</option>)}</select>
              <input name="sort_order" type="number" placeholder="Order" />
              <button type="submit">Add</button>
            </form>
          </details>
        );
      })}
    </main>
  );
}
