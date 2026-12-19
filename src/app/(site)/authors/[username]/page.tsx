import { notFound } from "next/navigation";
import { supabasePublic } from "@/lib/supabase/public";
import { publishedArticles } from "@/lib/content";
import ArticleCard from "@/components/ArticleCard";

export const revalidate = 300;
const https = (u?: string) => (u && /^https:\/\/\S+$/.test(u) ? u : null);

export default async function Author({ params }: { params: Promise<{ username: string }> }) {
  const username = (await params).username;
  if (!/^[a-z0-9_]{3,30}$/.test(username)) notFound();
  const { data: p } = await supabasePublic().from("profiles").select("id,full_name,bio,avatar_url,social_links,position:team_positions(title)").eq("username", username).eq("status", "active").maybeSingle();
  if (!p) notFound();
  const { data } = await publishedArticles().eq("author_id", p.id).limit(20);
  const l = (p.social_links ?? {}) as Record<string, string>;
  const links = (["website", "x", "linkedin"] as const).map((k) => [k, https(l[k])] as const).filter(([, u]) => u);
  return (
    <>
      {https(p.avatar_url ?? undefined) && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.avatar_url!} alt={p.full_name} width={96} height={96} style={{ objectFit: "cover" }} />}
      <h1>{p.full_name}</h1>
      {(p as any).position?.title && <p><em>{(p as any).position.title}</em></p>}
      {p.bio && <p>{p.bio}</p>}
      {links.length > 0 && <p>{links.map(([k, u]) => <a key={k} href={u!} rel="noopener noreferrer nofollow" style={{ marginRight: 12 }}>{k}</a>)}</p>}
      <h2>Stories</h2>
      {data?.length ? (data as any[]).map((a) => <ArticleCard key={a.id} a={a} />) : <p>No published stories yet.</p>}
    </>
  );
}
