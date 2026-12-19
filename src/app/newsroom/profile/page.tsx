import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { updateMyProfile } from "@/lib/actions/media-extra";

export default async function MyProfile({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: p } = await db.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const l = (p?.social_links ?? {}) as Record<string, string>;
  return (
    <main style={{ padding: 24, maxWidth: 520 }}>
      <h1>My profile</h1>
      {sp.error && <p role="alert">{sp.error}</p>}{sp.ok && <p role="status">Saved.</p>}
      <form action={updateMyProfile} style={{ display: "grid", gap: 8 }}>
        <input name="full_name" defaultValue={p?.full_name ?? ""} placeholder="Full name" required />
        <input name="username" defaultValue={p?.username ?? ""} placeholder="username (shown in your author page address)" />
        <textarea name="bio" defaultValue={p?.bio ?? ""} placeholder="Short biography" maxLength={600} rows={4} />
        <input name="avatar_url" defaultValue={p?.avatar_url ?? ""} placeholder="Photo URL (upload in Media, then paste)" />
        <input name="website" defaultValue={l.website ?? ""} placeholder="Website (https://)" />
        <input name="x" defaultValue={l.x ?? ""} placeholder="X profile (https://)" />
        <input name="linkedin" defaultValue={l.linkedin ?? ""} placeholder="LinkedIn (https://)" />
        <button type="submit">Save profile</button>
      </form>
    </main>
  );
}
