import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { createRole, updateRole, duplicateRole, setRoleActive } from "@/lib/actions/admin";
import PermissionPicker from "@/components/PermissionPicker";

export default async function Roles({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePermission("roles.manage");
  const sp = await searchParams;
  const db = await supabaseServer();
  const [{ data: roles }, { data: perms }, { data: rp }] = await Promise.all([
    db.from("roles").select("*").order("created_at"),
    db.from("permissions").select("*").order("group_name"),
    db.from("role_permissions").select("role_id,permission_key"),
  ]);
  return (
    <main style={{ padding: 24, maxWidth: 760 }}>
      <h1>Roles and permissions</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved.</p>}
      <details><summary>Create a role</summary>
        <form action={createRole} style={{ display: "grid", gap: 8 }}>
          <input name="name" placeholder="Role name (e.g. Sports Editor)" required />
          <input name="description" placeholder="Description" />
          <PermissionPicker perms={perms ?? []} />
          <button type="submit">Create role</button>
        </form>
        <p><small>Limit a role to one category (e.g. Sports) when you assign it to a person on the Users page.</small></p>
      </details>
      {(roles ?? []).map((r) => (
        <details key={r.id} style={{ borderTop: "1px solid #ddd", padding: "8px 0" }}>
          <summary>{r.name}{r.is_protected ? " (protected)" : ""}{!r.is_active ? " (inactive)" : ""}</summary>
          {r.description && <p>{r.description}</p>}
          {r.is_protected ? <p>The Owner role always has every permission and can't be edited.</p> : (
            <>
              <form action={updateRole.bind(null, r.id)}>
                <PermissionPicker perms={perms ?? []} selected={(rp ?? []).filter((x) => x.role_id === r.id).map((x) => x.permission_key)} />
                <button type="submit">Save permissions</button>
              </form>
              <form action={duplicateRole.bind(null, r.id)} style={{ marginTop: 8 }}>
                <input name="name" placeholder="Name for the copy" required /><button type="submit">Duplicate</button>
              </form>
              <form action={setRoleActive.bind(null, r.id, !r.is_active)} style={{ marginTop: 8 }}>
                <button type="submit">{r.is_active ? "Deactivate" : "Restore"}</button>
              </form>
            </>
          )}
        </details>
      ))}
    </main>
  );
}
