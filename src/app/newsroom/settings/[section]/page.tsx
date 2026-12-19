import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { SECTIONS } from "@/lib/settings-config";
import { saveSettings, uploadBrandAsset } from "@/lib/actions/settings";

export default async function SettingsSection({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<Record<string, string>> }) {
  const { section } = await params;
  const cfg = SECTIONS[section];
  if (!cfg) notFound();
  await requirePermission(cfg.perm);
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("site_settings").select("key,value");
  const cur: Record<string, any> = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  const plain = cfg.fields.filter((f) => f.type !== "image");
  const images = cfg.fields.filter((f) => f.type === "image");
  return (
    <main style={{ padding: 24, maxWidth: 560 }}>
      <h1>{cfg.title}</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved. The public site updates within a minute.</p>}
      <form action={saveSettings.bind(null, section)} style={{ display: "grid", gap: 12 }}>
        {plain.map((f) => (
          <label key={f.key} style={{ display: "grid", gap: 4 }}>
            <span>{f.label}</span>
            {f.type === "textarea" ? <textarea name={f.key} defaultValue={cur[f.key] ?? ""} rows={3} maxLength={500} />
              : f.type === "select" ? <select name={f.key} defaultValue={cur[f.key] ?? f.options![0]}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
              : f.type === "bool" ? <input type="checkbox" name={f.key} defaultChecked={cur[f.key] !== false} />
              : f.type === "number" ? <input type="number" name={f.key} min={f.min} max={f.max} defaultValue={cur[f.key] ?? f.min} />
              : f.type === "color" ? <input type="color" name={f.key} defaultValue={cur[f.key] ?? "#1F3A5F"} />
              : <input type={f.type === "email" ? "email" : f.type === "url" ? "url" : "text"} name={f.key} defaultValue={cur[f.key] ?? ""} maxLength={500} />}
            {f.help && <small>{f.help}</small>}
          </label>
        ))}
        <button type="submit">Save {cfg.title.toLowerCase()}</button>
      </form>
      {images.map((f) => (
        <section key={f.key} style={{ marginTop: 24, borderTop: "1px solid #ddd", paddingTop: 12 }}>
          <h2 style={{ fontSize: 18 }}>{f.label}</h2>
          {cur[f.key] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={cur[f.key]} alt={`Current ${f.label}`} style={{ maxHeight: 80, maxWidth: "100%", background: "#eee" }} /> : <p>None uploaded yet.</p>}
          {f.help && <p><small>{f.help}</small></p>}
          <form action={uploadBrandAsset.bind(null, f.key)} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input type="file" name="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" required /><button type="submit">Upload and use</button>
          </form>
        </section>
      ))}
    </main>
  );
}
