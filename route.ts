import { publishedArticles } from "@/lib/content";
import { getPublicSettings, siteUrl } from "@/lib/settings";

export const revalidate = 600;
const ENT: Record<string, string> = { "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" };
const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ENT[c]);

export async function GET() {
  const [s, { data }] = await Promise.all([getPublicSettings(), publishedArticles().limit(30)]);
  const name = s["general.site_name"] ?? "VoicePoint Media";
  const items = ((data ?? []) as any[]).map((a) =>
    `<item><title>${esc(a.headline)}</title><link>${siteUrl()}/article/${a.slug}</link><guid>${siteUrl()}/article/${a.slug}</guid><pubDate>${new Date(a.published_at).toUTCString()}</pubDate><description>${esc(a.summary ?? "")}</description></item>`).join("");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(name)}</title><link>${siteUrl()}</link><description>${esc(name)}</description>${items}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
