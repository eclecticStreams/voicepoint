import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { addVideo, deleteVideo, toggleFeatured } from "@/lib/actions/media-extra";

export default async function Videos({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("videos.manage");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data }, { data: cats }] = await Promise.all([db.from("videos").select("*").order("created_at", { ascending: false }), db.from("categories").select("id,name").order("name")]);
  return (
    <main style={{ padding: 24, maxWidth: 720 }}>
      <h1>Videos</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Done.</p>}
      <form action={addVideo} style={{ display: "grid", gap: 8, maxWidth: 420 }}>
        <input name="url" placeholder="YouTube link" required /><input name="title" placeholder="Title" required maxLength={150} />
        <textarea name="description" placeholder="Description" maxLength={1000} />
        <select name="category_id" defaultValue=""><option value="">No category</option>{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <label><input type="checkbox" name="is_featured" /> Featured</label><button type="submit">Add video</button>
      </form>
      <ul>{(data ?? []).map((v) => (
        <li key={v.id}>{v.title}{v.is_featured ? " ★" : ""}
          <form action={toggleFeatured.bind(null, v.id, !v.is_featured)} style={{ display: "inline", marginLeft: 8 }}><button type="submit">{v.is_featured ? "Unfeature" : "Feature"}</button></form>
          <form action={deleteVideo.bind(null, v.id)} style={{ display: "inline", marginLeft: 4 }}><button type="submit">Delete</button></form></li>
      ))}</ul>
      {!data?.length && <p>No videos yet.</p>}
    </main>
  );
}
