import type { Metadata } from "next";
import { getPublicSettings, siteUrl } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getPublicSettings();
  const name = s["general.site_name"] ?? "VoicePoint Media";
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: s["seo.default_title"] || name, template: `%s | ${name}` },
    description: s["seo.default_description"] || s["general.description"] || undefined,
    icons: s["brand.favicon"] ? { icon: s["brand.favicon"] } : undefined,
    openGraph: { siteName: name, images: s["brand.share_image"] ? [s["brand.share_image"]] : undefined },
    robots: s["seo.index_site"] === false ? { index: false, follow: false } : undefined,
    verification: s["seo.google_verification"] ? { google: s["seo.google_verification"] } : undefined,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getPublicSettings();
  return (<html lang={s["general.language"] ?? "en"}><body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>{children}</body></html>);
}
