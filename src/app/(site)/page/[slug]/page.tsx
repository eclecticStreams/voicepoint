import { notFound } from "next/navigation";
import { supabasePublic } from "@/lib/supabase/public";
import RichContent from "@/components/RichContent";

export const revalidate = 60;

export default async function StaticPage({ params }: { params: Promise<{ slug: string }> }) {
  const { data: p } = await supabasePublic().from("pages").select("title,body,effective_date")
    .eq("slug", (await params).slug).eq("status", "published").maybeSingle();
  if (!p) notFound();
  return (<article><h1>{p.title}</h1><RichContent doc={p.body} /></article>);
}
