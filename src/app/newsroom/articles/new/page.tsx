import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { createArticle } from "@/lib/actions/articles";
import ArticleForm from "@/components/ArticleForm";

export default async function NewArticle({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requirePermission("articles.create");
  const { error } = await searchParams;
  const db = await supabaseServer();
  const [{ data: categories }, { data: types }, { data: tags }] = await Promise.all([
    db.from("categories").select("id,name").order("sort_order"),
    db.from("article_types").select("id,name").eq("is_active", true).order("name"),
    db.from("tags").select("id,name").is("archived_at", null).order("name"),
  ]);
  return (
    <main style={{ padding: 24 }}>
      <h1>New article</h1>
      {error && <p role="alert">{error === "denied" ? "You can't create articles in that category." : "Please check the form."}</p>}
      <ArticleForm action={createArticle} categories={categories ?? []} types={types ?? []} tags={tags ?? []} />
    </main>
  );
}
