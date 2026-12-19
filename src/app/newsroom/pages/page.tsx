import Link from "next/link";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { createPage } from "@/lib/actions/pages";

export default async function Pages({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("settings.edit_legal");
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data } = await db.from("pages").select("id,title,slug,kind,status").order("kind").order("title");
  return (
    <main style={{ padding: 24, maxWidth: 720 }}>
      <h1>Pages and policies</h1>
      {sp.error && <p role="alert">{sp.error}</p>}
      <details><summary>Create a page</summary>
        <form action={createPage} style={{ display: "grid", gap: 8, maxWidth: 420 }}>
          <input name="title" placeholder="Title" required />
          <input name="slug" placeholder="web-address (lowercase-with-hyphens)" required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
          <select name="kind" defaultValue="static"><option value="static">Static page</option><option value="policy">Policy</option><option value="campaign">Campaign</option><option value="landing">Landing page</option></select>
          <button type="submit">Create</button>
        </form>
      </details>
      <ul>{(data ?? []).map((p) => <li key={p.id}><Link href={`/newsroom/pages/${p.id}`}>{p.title}</Link> · {p.kind} · {p.status} · /page/{p.slug}</li>)}</ul>
    </main>
  );
}
