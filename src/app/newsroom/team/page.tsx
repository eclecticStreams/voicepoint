import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { createPosition, createDepartment, setUserPosition } from "@/lib/actions/media-extra";

export default async function Team({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("users.edit");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: users }, { data: pos }, { data: deps }] = await Promise.all([
    db.from("profiles").select("id,full_name,position_id,department_id").order("full_name"),
    db.from("team_positions").select("id,title").order("sort_order"), db.from("departments").select("id,name").order("name"),
  ]);
  return (
    <main style={{ padding: 24, maxWidth: 720 }}>
      <h1>Team positions</h1>
      <p><small>A person&apos;s job title does not change what they can do in the system. Permissions come from roles.</small></p>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved.</p>}
      <form action={createPosition} style={{ display: "flex", gap: 6 }}><input name="title" placeholder="New position" /><button type="submit">Add position</button></form>
      <form action={createDepartment} style={{ display: "flex", gap: 6, marginTop: 6 }}><input name="name" placeholder="New department" /><button type="submit">Add department</button></form>
      {(users ?? []).map((u) => (
        <form key={u.id} action={setUserPosition.bind(null, u.id)} style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0" }}>
          <strong style={{ minWidth: 160 }}>{u.full_name}</strong>
          <select name="position_id" defaultValue={u.position_id ?? ""}><option value="">No position</option>{(pos ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
          <select name="department_id" defaultValue={u.department_id ?? ""}><option value="">No department</option>{(deps ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
          <button type="submit">Save</button>
        </form>
      ))}
    </main>
  );
}
