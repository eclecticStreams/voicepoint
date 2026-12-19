import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { uploadMedia, updateMedia, archiveMedia } from "@/lib/actions/media";

export default async function Media({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("media.view");
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("media_assets").select("*").is("archived_at", null).order("created_at", { ascending: false }).limit(60);
  const url = (p: string) => db.storage.from("media").getPublicUrl(p).data.publicUrl;
  return (
    <main style={{ padding: 24 }}>
      <h1>Media library</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Done.</p>}
      <form action={uploadMedia} style={{ display: "grid", gap: 8, maxWidth: 420 }}>
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" required />
        <input name="alt_text" placeholder="Alternative text (required)" required maxLength={300} />
        <input name="caption" placeholder="Caption" maxLength={300} />
        <input name="credit" placeholder="Credit (e.g. Photo: Name/Agency)" maxLength={150} />
        <button type="submit">Upload (max 10 MB)</button>
      </form>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", marginTop: 24 }}>
        {(data ?? []).map((m) => (
          <div key={m.id} style={{ border: "1px solid #ddd", padding: 8 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url(m.storage_path)} alt={m.alt_text ?? ""} loading="lazy" style={{ width: "100%", height: 140, objectFit: "cover" }} />
            <input readOnly value={url(m.storage_path)} aria-label="Image URL" style={{ width: "100%" }} />
            <form action={updateMedia.bind(null, m.id)} style={{ display: "grid", gap: 4 }}>
              <input name="alt_text" defaultValue={m.alt_text ?? ""} placeholder="Alt text" />
              <input name="caption" defaultValue={m.caption ?? ""} placeholder="Caption" />
              <input name="credit" defaultValue={m.credit ?? ""} placeholder="Credit" />
              <button type="submit">Save</button>
            </form>
            <form action={archiveMedia.bind(null, m.id)}><button type="submit">Archive</button></form>
          </div>
        ))}
      </div>
      {!data?.length && <p>No images uploaded yet.</p>}
    </main>
  );
}
