export type Field = {
  key: string; label: string; help?: string;
  type: "text" | "textarea" | "email" | "url" | "color" | "select" | "number" | "bool" | "image";
  options?: string[]; min?: number; max?: number;
};
export type Section = { title: string; perm: string; fields: Field[] };

export const FONTS = ["Source Serif 4", "Inter", "Merriweather", "Playfair Display", "Lora", "Roboto", "Open Sans", "Noto Serif", "Libre Baskerville"];
const social = (k: string, label: string): Field => ({ key: `social.${k}`, label: `${label} URL`, type: "url" });

export const SECTIONS: Record<string, Section> = {
  brand: {
    title: "Brand identity", perm: "settings.edit_brand",
    fields: [
      { key: "brand.brand_name", label: "Brand name", type: "text" },
      { key: "brand.short_name", label: "Short name", type: "text" },
      { key: "brand.primary_color", label: "Primary colour", type: "color" },
      { key: "brand.secondary_color", label: "Secondary colour", type: "color" },
      { key: "brand.accent_color", label: "Accent colour (links)", type: "color" },
      { key: "brand.background_color", label: "Background colour", type: "color" },
      { key: "brand.text_color", label: "Text colour", type: "color" },
      { key: "brand.heading_font", label: "Heading font", type: "select", options: FONTS },
      { key: "brand.body_font", label: "Body font", type: "select", options: FONTS },
      { key: "brand.logo_primary", label: "Logo (header, footer, login)", help: "PNG, JPEG, WebP or SVG. Recommended: wide logo, at least 600 px wide, under 2 MB.", type: "image" },
      { key: "brand.favicon", label: "Favicon", help: "Square PNG or SVG, at least 192 px.", type: "image" },
      { key: "brand.share_image", label: "Default social-sharing image", help: "1200 x 630 px recommended.", type: "image" },
    ],
  },
  general: {
    title: "General settings", perm: "settings.edit_general",
    fields: [
      { key: "general.site_name", label: "Website name", type: "text" },
      { key: "general.tagline", label: "Tagline", type: "text" },
      { key: "general.description", label: "Publication description", type: "textarea" },
      { key: "general.contact_email", label: "Contact email", type: "email" },
      { key: "general.editorial_email", label: "Editorial email", type: "email" },
      { key: "general.advertising_email", label: "Advertising email", type: "email" },
      { key: "general.phone", label: "Telephone", type: "text" },
      { key: "general.address", label: "Office address", type: "textarea" },
      { key: "general.country", label: "Country", type: "text" },
      { key: "general.timezone", label: "Publication time zone", type: "select", options: ["Africa/Lagos", "UTC", "Europe/London", "America/New_York"] },
      { key: "general.language", label: "Default language", type: "select", options: ["en", "fr", "ha", "yo", "ig"] },
      { key: "general.copyright", label: "Copyright notice", type: "text" },
      { key: "general.footer_description", label: "Footer description", type: "textarea" },
    ],
  },
  appearance: {
    title: "Appearance", perm: "settings.edit_general",
    fields: [
      { key: "appearance.border_radius", label: "Corner radius (px, 0 to 24)", type: "number", min: 0, max: 24 },
      { key: "appearance.reading_width", label: "Article reading width (px, 480 to 960)", type: "number", min: 480, max: 960 },
      { key: "appearance.base_font_size", label: "Base font size (px, 14 to 22)", type: "number", min: 14, max: 22 },
    ],
  },
  seo: {
    title: "SEO", perm: "settings.edit_seo",
    fields: [
      { key: "seo.default_title", label: "Default SEO title", type: "text" },
      { key: "seo.default_description", label: "Default SEO description", type: "textarea" },
      { key: "seo.index_site", label: "Allow search engines to index the site", type: "bool" },
      { key: "seo.google_verification", label: "Google Search Console verification code", help: "Only the code from the meta tag's content value.", type: "text" },
    ],
  },
  social: {
    title: "Social media", perm: "settings.edit_social",
    fields: [social("facebook", "Facebook"), social("instagram", "Instagram"), social("x", "X"), social("youtube", "YouTube"),
      social("tiktok", "TikTok"), social("linkedin", "LinkedIn"), social("whatsapp", "WhatsApp Channel")],
  },
};
