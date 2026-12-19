import type { MetadataRoute } from "next";
import { getPublicSettings, siteUrl } from "@/lib/settings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const s = await getPublicSettings();
  if (s["seo.index_site"] === false) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/newsroom", "/login", "/auth", "/api"] }], sitemap: `${siteUrl()}/sitemap.xml` };
}
