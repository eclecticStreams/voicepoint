import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";

const LINKS: [string, string, string][] = [
  ["/newsroom", "Dashboard", "dashboard.view"],
  ["/newsroom/articles", "Articles", "articles.view"],
  ["/newsroom/media", "Media", "media.view"],
  ["/newsroom/categories", "Categories", "categories.view"],
  ["/newsroom/taxonomy/tags", "Tags", "tags.manage"],
  ["/newsroom/taxonomy/article_types", "Article types", "article_types.manage"],
  ["/newsroom/homepage", "Homepage", "homepage.view"],
  ["/newsroom/videos", "Videos", "videos.manage"],
  ["/newsroom/inbox", "Inbox", "tips.view"],
  ["/newsroom/users", "Users", "users.view"],
  ["/newsroom/roles", "Roles", "roles.manage"],
  ["/newsroom/team", "Team", "users.edit"],
  ["/newsroom/console", "Owner console", "settings.view"],
  ["/newsroom/profile", "My profile", "dashboard.view"],
];

export default async function NewsroomLayout({ children }: { children: React.ReactNode }) {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return <>{children}</>;
  const allowed = await Promise.all(LINKS.map(async ([, , p]) => (await db.rpc("has_permission", { p_key: p, p_category: null })).data === true));
  return (
    <div>
      <nav aria-label="Newsroom" style={{ display: "flex", flexWrap: "wrap", gap: 14, padding: "10px 24px", background: "#f3f3f3" }}>
        {LINKS.filter((_, i) => allowed[i]).map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        <Link href="/" style={{ marginLeft: "auto" }}>View site</Link>
      </nav>
      {children}
    </div>
  );
}
