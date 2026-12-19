import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Dashboard() {
  await requirePermission("dashboard.view");
  const db = await supabaseServer();
  const count = async (status: string) =>
    (await db.from("articles").select("id", { count: "exact", head: true }).eq("status", status)).count ?? 0;
  const [published, drafts, submitted, scheduled] = await Promise.all(
    ["published", "draft", "submitted", "scheduled"].map(count)
  );
  return (
    <main style={{ padding: 24 }}>
      <h1>Newsroom</h1>
      <ul>
        <li>Published: {published}</li><li>Drafts: {drafts}</li>
        <li>Awaiting review: {submitted}</li><li>Scheduled: {scheduled}</li>
      </ul>
    </main>
  );
}
