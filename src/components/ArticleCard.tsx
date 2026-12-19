import Link from "next/link";
import { fmtDate } from "@/lib/content";

export default function ArticleCard({ a, big = false }: { a: any; big?: boolean }) {
  return (
    <article style={{ marginBottom: 20 }}>
      {a.featured_image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={a.featured_image_url} alt="" loading="lazy" style={{ width: "100%", height: "auto", maxHeight: big ? 420 : 200, objectFit: "cover" }} />
      )}
      {a.category && <small><Link href={`/category/${a.category.slug}`}>{a.category.name}</Link></small>}
      {big ? <h2 style={{ margin: "4px 0" }}><Link href={`/article/${a.slug}`}>{a.headline}</Link></h2>
           : <h3 style={{ margin: "4px 0" }}><Link href={`/article/${a.slug}`}>{a.headline}</Link></h3>}
      {a.summary && <p style={{ margin: "4px 0" }}>{a.summary}</p>}
      <small>{a.author?.full_name && <>{a.author.full_name} · </>}{fmtDate(a.published_at)}</small>
    </article>
  );
}
