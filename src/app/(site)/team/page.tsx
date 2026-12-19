import Link from "next/link";
import { supabasePublic } from "@/lib/supabase/public";

export const revalidate = 300;
export const metadata = { title: "Our team" };

export default async function TeamPage() {
  const { data } = await supabasePublic().from("profiles").select("full_name,username,bio,position:team_positions(title,sort_order),department:departments(name)")
    .eq("status", "active").not("position_id", "is", null);
  const rows = ((data ?? []) as any[]).sort((a, b) => (a.position?.sort_order ?? 99) - (b.position?.sort_order ?? 99));
  const groups = [...new Set(rows.map((r) => r.department?.name ?? "Newsroom"))];
  return (
    <>
      <h1>Our team</h1>
      {rows.length ? groups.map((g) => (
        <section key={g}><h2>{g}</h2>{rows.filter((r) => (r.department?.name ?? "Newsroom") === g).map((r) => (
          <p key={r.full_name}>{r.username ? <Link href={`/authors/${r.username}`}><strong>{r.full_name}</strong></Link> : <strong>{r.full_name}</strong>} · {r.position.title}</p>
        ))}</section>
      )) : <p>Team details coming soon.</p>}
    </>
  );
}
