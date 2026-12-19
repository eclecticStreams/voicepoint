import Link from "next/link";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";

const ITEMS: [string, string, string, string][] = [
  ["Brand identity", "Logo, favicon, colours, fonts", "/newsroom/settings/brand", "settings.edit_brand"],
  ["General settings", "Name, contacts, time zone, footer text", "/newsroom/settings/general", "settings.edit_general"],
  ["Appearance", "Corner radius, reading width, text size", "/newsroom/settings/appearance", "settings.edit_general"],
  ["Menus", "Header, footer and dropdown navigation", "/newsroom/navigation", "settings.edit_navigation"],
  ["Pages and policies", "About, editorial and legal pages", "/newsroom/pages", "settings.edit_legal"],
  ["SEO", "Default titles, indexing, verification", "/newsroom/settings/seo", "settings.edit_seo"],
  ["Social media", "Account links shown in the footer", "/newsroom/settings/social", "settings.edit_social"],
  ["Integrations", "Google Analytics", "/newsroom/integrations", "settings.integrations"],
  ["Activity log", "Who changed what, and when", "/newsroom/audit", "audit.view"],
];

export default async function Console() {
  await requirePermission("settings.view");
  const db = await supabaseServer();
  const ok = await Promise.all(ITEMS.map(async (i) => (await db.rpc("has_permission", { p_key: i[3], p_category: null })).data === true));
  return (
    <main style={{ padding: 24, maxWidth: 640 }}>
      <h1>Owner console</h1>
      <p>Users, roles, categories, tags, article types and the homepage have their own menu items above.</p>
      <ul>{ITEMS.filter((_, i) => ok[i]).map(([t, d, h]) => <li key={h} style={{ margin: "10px 0" }}><Link href={h}>{t}</Link><br /><small>{d}</small></li>)}</ul>
    </main>
  );
}
