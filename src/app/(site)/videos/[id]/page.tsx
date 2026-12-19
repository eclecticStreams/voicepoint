import { notFound } from "next/navigation";
import { supabasePublic } from "@/lib/supabase/public";

export const revalidate = 60;

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data: v } = await supabasePublic().from("videos").select("*").eq("id", id).lte("published_at", new Date().toISOString()).maybeSingle();
  if (!v || !/^[A-Za-z0-9_-]{11}$/.test(v.youtube_id)) notFound();
  return (
    <article style={{ maxWidth: "var(--reading-width, 700px)", margin: "0 auto" }}>
      <h1>{v.title}</h1>
      <div style={{ aspectRatio: "16/9" }}>
        <iframe src={`https://www.youtube-nocookie.com/embed/${v.youtube_id}`} title={v.title} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen style={{ width: "100%", height: "100%", border: 0 }} />
      </div>
      {v.description && <p style={{ whiteSpace: "pre-wrap" }}>{v.description}</p>}
    </article>
  );
}
