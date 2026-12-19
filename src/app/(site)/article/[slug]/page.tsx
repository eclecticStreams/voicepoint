import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { publishedArticles, ARTICLE_LIST, fmtDate, readingTime, plainText } from "@/lib/content";
import { getPublicSettings, siteUrl } from "@/lib/settings";
import RichContent from "@/components/RichContent";
import ViewPing from "@/components/ViewPing";

export const revalidate = 60;

async function load(slug: string) {
  const { data } = await publishedArticles(`${ARTICLE_LIST},primary_category_id,body,image_caption,image_credit,seo_title,seo_description,canonical_url,correction_notice,updated_at`)
    .eq("slug", slug).maybeSingle();
  return data as any;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = await load((await params).slug);
  if (!a) return {};
  const title = a.seo_title || a.headline;
  const description = a.seo_description || a.summary || plainText(a.body).slice(0, 160);
  return {
    title, description,
    alternates: { canonical: a.canonical_url || `${siteUrl()}/article/${a.slug}` },
    openGraph: { type: "article", title, description, publishedTime: a.published_at, images: a.featured_image_url ? [a.featured_image_url] : undefined },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const a = await load((await params).slug);
  if (!a) notFound();
  const s = await getPublicSettings();
  const { data: related } = await publishedArticles().eq("primary_category_id", a.primary_category_id).neq("id", a.id).limit(3);
  const ld = {
    "@context": "https://schema.org", "@type": "NewsArticle", headline: a.headline,
    datePublished: a.published_at, dateModified: a.updated_at,
    image: a.featured_image_url ? [a.featured_image_url] : undefined,
    author: a.author ? { "@type": "Person", name: a.author.full_name } : undefined,
    publisher: { "@type": "Organization", name: s["general.site_name"] ?? "VoicePoint Media" },
    mainEntityOfPage: `${siteUrl()}/article/${a.slug}`,
  };
  return (
    <article style={{ maxWidth: "var(--reading-width, 700px)", margin: "0 auto" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      {a.category && <small><Link href={`/category/${a.category.slug}`}>{a.category.name}</Link></small>}
      <h1 style={{ lineHeight: 1.2 }}>{a.headline}</h1>
      {a.summary && <p style={{ fontSize: 20, color: "#444" }}>{a.summary}</p>}
      <p><small>{a.author?.full_name && <>By {a.author.full_name} · </>}{fmtDate(a.published_at, s["general.timezone"])} · {readingTime(a.body)} min read</small></p>
      {a.correction_notice && <p role="note" style={{ background: "#fff4d6", padding: 12 }}><strong>Correction:</strong> {a.correction_notice}</p>}
      {a.featured_image_url && (
        <figure style={{ margin: "16px 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.featured_image_url} alt={a.image_caption ?? ""} style={{ width: "100%", height: "auto" }} />
          {(a.image_caption || a.image_credit) && <figcaption><small>{a.image_caption} {a.image_credit && `(${a.image_credit})`}</small></figcaption>}
        </figure>
      )}
      <RichContent doc={a.body} />
      <ViewPing id={a.id} />
      {related?.length ? (<aside><h2>Related</h2><ul>{(related as any[]).map((r) => <li key={r.id}><Link href={`/article/${r.slug}`}>{r.headline}</Link></li>)}</ul></aside>) : null}
    </article>
  );
}
