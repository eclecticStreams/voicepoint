import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { saveGaId } from "@/lib/actions/media-extra";

export default async function Integrations({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("settings.integrations");
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("site_settings").select("value").eq("key", "analytics.ga_id").maybeSingle();
  return (
    <main style={{ padding: 24, maxWidth: 520 }}>
      <h1>Integrations</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved.</p>}
      <form action={saveGaId} style={{ display: "grid", gap: 8 }}>
        <label>Google Analytics measurement ID<input name="ga_id" defaultValue={(data?.value as string) ?? ""} placeholder="G-XXXXXXXXXX" /></label>
        <small>Analytics only loads for visitors who accept the cookie banner. Leave blank to turn it off.</small>
        <button type="submit">Save</button>
      </form>
    </main>
  );
}
