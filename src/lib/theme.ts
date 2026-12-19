// Turns saved settings into CSS. Every value is re-validated here as well as in the database,
// so a bad value can never inject CSS or scripts into the page.
const HEX = /^#[0-9a-fA-F]{6}$/, FONT = /^[A-Za-z0-9 ]{2,40}$/;
const color = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v : d);
const font = (v: unknown, d: string) => (typeof v === "string" && FONT.test(v) ? v : d);
const num = (v: unknown, min: number, max: number, d: number) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : d; };

export function theme(s: Record<string, any>) {
  const heading = font(s["brand.heading_font"], "Source Serif 4"), body = font(s["brand.body_font"], "Inter");
  const css = `.site{--brand:${color(s["brand.primary_color"], "#1F3A5F")};--brand-2:${color(s["brand.secondary_color"], "#C8A951")};` +
    `--accent:${color(s["brand.accent_color"], "#0B5FFF")};--bg:${color(s["brand.background_color"], "#FFFFFF")};--text:${color(s["brand.text_color"], "#111111")};` +
    `--radius:${num(s["appearance.border_radius"], 0, 24, 4)}px;--reading-width:${num(s["appearance.reading_width"], 480, 960, 700)}px;` +
    `--font-heading:'${heading}',Georgia,serif;--font-body:'${body}',system-ui,sans-serif;}` +
    `.site{background:var(--bg);color:var(--text);font-family:var(--font-body);font-size:${num(s["appearance.base_font_size"], 14, 22, 16)}px;min-height:100vh}` +
    `.site h1,.site h2,.site h3{font-family:var(--font-heading)}.site a{color:var(--accent)}` +
    `.site img,.site button,.site input,.site select,.site textarea{border-radius:var(--radius)}`;
  const families = [...new Set([heading, body])].map((f) => "family=" + encodeURIComponent(f).replace(/%20/g, "+") + ":wght@400;500;700").join("&");
  return { css, fontsHref: `https://fonts.googleapis.com/css2?${families}&display=swap` };
}
