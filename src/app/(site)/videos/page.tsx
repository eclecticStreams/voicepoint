import Link from "next/link";
import { supabasePublic } from "@/lib/supabase/public";

export const revalidate = 60;
export const metadata = { title: "Videos" };

export default async function Videos() {
  const { data } = await supabasePublic().from("videos").select("id,title,thumbnail_url,is_featured").lte("published_at", new Date().toISOString())
    .order("is_featured", { ascending: false }).order("published_at", { ascending: false }).limit(48);
  return (
    <>
      <h1>Videos</h1>
      {data?.length ? (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))" }}>
          {data.map((v) => (
            <Link key={v.id} href={`/videos/${v.id}`} style={{ textDecoration: "none" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {v.thumbnail_url && <img src={v.thumbnail_url} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover" }} />}
              <div>{v.is_featured && "★ "}{v.title}</div>
            </Link>
          ))}
        </div>
      ) : <p>No videos published yet.</p>}
    </>
  );
}
