import Link from "next/link";
import { supabasePublic } from "@/lib/supabase/public";

export const revalidate = 300;
export const metadata = { title: "Our writers" };

export default async function Authors() {
  const db = supabasePublic();
  const { data: arts } = await db.from("articles").select("author_id").eq("status", "published").lte("published_at", new Date().toISOString()).not("author_id", "is", null).limit(2000);
  const ids = [...new Set((arts ?? []).map((a) => a.author_id as string))];
  const { data } = ids.length ? await db.from("profiles").select("full_name,username,bio").in("id", ids).not("username", "is", null).order("full_name") : { data: [] };
  return (
    <>
      <h1>Our writers</h1>
      {data?.length ? data.map((p: any) => (
        <div key={p.username} style={{ margin: "12px 0" }}><Link href={`/authors/${p.username}`}><strong>{p.full_name}</strong></Link>{p.bio && <p style={{ margin: "2px 0" }}>{p.bio}</p>}</div>
      )) : <p>No author profiles yet.</p>}
    </>
  );
}
