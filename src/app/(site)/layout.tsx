import Link from "next/link";
import { supabasePublic } from "@/lib/supabase/public";
import { getPublicSettings } from "@/lib/settings";
import { theme } from "@/lib/theme";
import BrandMark from "@/components/BrandMark";
import Analytics from "@/components/Analytics";

export const revalidate = 60;

const href = (i: any) => i.url ?? (i.category ? `/category/${i.category.slug}` : i.page ? `/page/${i.page.slug}` : "#");
const SOCIAL: [string, string][] = [["facebook", "Facebook"], ["instagram", "Instagram"], ["x", "X"], ["youtube", "YouTube"], ["tiktok", "TikTok"], ["linkedin", "LinkedIn"], ["whatsapp", "WhatsApp"]];

async function menu(key: string) {
  const db = supabasePublic();
  const { data: m } = await db.from("navigation_menus").select("id").eq("key", key).maybeSingle();
  if (!m) return [];
  const { data } = await db.from("navigation_items")
    .select("id,parent_id,label,url,category:categories(slug),page:pages(slug)").eq("menu_id", m.id).order("sort_order");
  return (data ?? []) as any[];
}

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [s, main, footer, { data: breaking }] = await Promise.all([
    getPublicSettings(), menu("main"), menu("footer"),
    supabasePublic().from("breaking_news").select("headline,article:articles(slug)").order("priority", { ascending: false }).limit(3),
  ]);
  const { css, fontsHref } = theme(s);
  const name = s["general.site_name"] ?? "VoicePoint Media";
  const top = main.filter((i) => !i.parent_id);
  const socials = SOCIAL.filter(([k]) => s[`social.${k}`]);
  return (
    <div className="site">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <link rel="stylesheet" href={fontsHref} />
      {breaking?.length ? (
        <div role="status" style={{ background: "#b00020", color: "#fff", padding: "6px 16px" }}>
          <strong>BREAKING: </strong>
          {breaking.map((b: any, i) => (
            <span key={i}>{i > 0 && " · "}{b.article ? <Link href={`/article/${b.article.slug}`} style={{ color: "#fff" }}>{b.headline}</Link> : b.headline}</span>
          ))}
        </div>
      ) : null}
      <header style={{ padding: "12px 16px", borderBottom: "3px solid var(--brand-2)" }}>
        <Link href="/" style={{ textDecoration: "none" }}><BrandMark s={s} /></Link>
        {s["general.tagline"] && <div><small>{s["general.tagline"]}</small></div>}
        <nav aria-label="Main" style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 8 }}>
          {top.map((i) => {
            const kids = main.filter((k) => k.parent_id === i.id);
            return kids.length ? (
              <details key={i.id}><summary style={{ cursor: "pointer" }}>{i.label}</summary>
                <div style={{ display: "grid", gap: 4, padding: "4px 0" }}>
                  <Link href={href(i)}>All {i.label}</Link>{kids.map((k) => <Link key={k.id} href={href(k)}>{k.label}</Link>)}
                </div></details>
            ) : <Link key={i.id} href={href(i)}>{i.label}</Link>;
          })}
          <Link href="/search">Search</Link>
        </nav>
      </header>
      <div style={{ maxWidth: 960, margin: "0 auto", padding: 16 }}>{children}</div>
      <footer style={{ padding: 16, borderTop: "1px solid #ddd", marginTop: 32 }}>
        <BrandMark s={s} height={32} />
        {s["general.footer_description"] && <p>{s["general.footer_description"]}</p>}
        <nav aria-label="Footer" style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
          {footer.map((i) => <Link key={i.id} href={href(i)}>{i.label}</Link>)}
          <Link href="/authors">Writers</Link><Link href="/team">Team</Link><Link href="/contact">Contact and tips</Link><Link href="/feed.xml">RSS</Link>
        </nav>
        {socials.length > 0 && <p>{socials.map(([k, label]) => <a key={k} href={s[`social.${k}`]} rel="noopener noreferrer" style={{ marginRight: 12 }}>{label}</a>)}</p>}
        <p><small>{s["general.contact_email"]} {s["general.phone"]}</small></p>
        <small>{s["general.copyright"] || `© ${new Date().getFullYear()} ${name}`}</small>
      </footer>
      {s["analytics.ga_id"] && <Analytics gaId={s["analytics.ga_id"]} />}
    </div>
  );
}
