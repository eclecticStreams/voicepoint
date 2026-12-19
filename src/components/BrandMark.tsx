export default function BrandMark({ s, height = 40 }: { s: Record<string, any>; height?: number }) {
  const name = s["brand.brand_name"] || s["general.site_name"] || "VoicePoint Media";
  const logo = s["brand.logo_primary"];
  // eslint-disable-next-line @next/next/no-img-element
  if (logo) return <img src={logo} alt={name} style={{ height, width: "auto", maxWidth: "100%" }} />;
  return <span style={{ fontSize: 26, fontWeight: 700, color: "var(--brand, #1F3A5F)", fontFamily: "var(--font-heading, Georgia, serif)" }}>{name}</span>;
}
