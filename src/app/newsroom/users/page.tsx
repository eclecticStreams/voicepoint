import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { inviteUser, assignRole, removeRole, setUserStatus } from "@/lib/actions/admin";

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("users.view");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: users }, { data: roles }, { data: cats }] = await Promise.all([
    db.from("profiles").select("id,full_name,email,status,user_roles!user_roles_user_id_fkey(id,role:roles(name),category:categories(name))").order("full_name"),
    db.from("roles").select("id,name").eq("is_active", true).order("name"),
    db.from("categories").select("id,name").order("name"),
  ]);
  const roleSelect = (<select name="role_id" required defaultValue=""><option value="" disabled>Role</option>{(roles ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>);
  const catSelect = (<select name="category_id" defaultValue=""><option value="">All categories</option>{(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name} only</option>)}</select>);
  return (
    <main style={{ padding: 24, maxWidth: 760 }}>
      <h1>Users</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Done.</p>}
      <details><summary>Invite someone</summary>
        <form action={inviteUser} style={{ display: "grid", gap: 8, maxWidth: 420 }}>
          <input name="name" placeholder="Full name" required /><input name="email" type="email" placeholder="Email" required />
          {roleSelect}{catSelect}<button type="submit">Send invitation</button>
        </form>
      </details>
      {(users ?? []).map((u: any) => (
        <div key={u.id} style={{ borderTop: "1px solid #ddd", padding: "8px 0" }}>
          <strong>{u.full_name}</strong> · {u.email} · {u.status}
          <ul>{u.user_roles.map((a: any) => (
            <li key={a.id}>{a.role?.name}{a.category ? ` (${a.category.name} only)` : ""}
              <form action={removeRole.bind(null, a.id)} style={{ display: "inline", marginLeft: 8 }}><button type="submit">Remove</button></form></li>
          ))}</ul>
          <form action={assignRole.bind(null, u.id)} style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{roleSelect}{catSelect}<button type="submit">Add role</button></form>
          <form action={setUserStatus.bind(null, u.id, u.status === "suspended" ? "active" : "suspended")} style={{ marginTop: 6 }}>
            <button type="submit">{u.status === "suspended" ? "Restore access" : "Suspend"}</button></form>
        </div>
      ))}
    </main>
  );
}
