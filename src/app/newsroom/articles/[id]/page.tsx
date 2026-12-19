import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/permissions";
import { supabaseServer } from "@/lib/supabase/server";
import { saveArticle, transitionArticle, autosaveArticle } from "@/lib/actions/articles";
import ArticleForm from "@/components/ArticleForm";

// Which buttons to offer per status. The database still decides whether the move is allowed.
const MOVES: Record<string, { to: string; label: string; needsComment?: boolean; schedule?: boolean }[]> = {
  draft: [{ to: "submitted", label: "Submit for review" }],
  revision_requested: [{ to: "submitted", label: "Resubmit" }],
  submitted: [{ to: "in_review", label: "Start review" }],
  in_review: [{ to: "approved", label: "Approve" }, { to: "revision_requested", label: "Request revisions", needsComment: true }],
  approved: [{ to: "published", label: "Publish now" }, { to: "scheduled", label: "Schedule", schedule: true }],
  scheduled: [{ to: "approved", label: "Cancel schedule" }],
  published: [{ to: "archived", label: "Archive" }, { to: "withdrawn", label: "Withdraw", needsComment: true }],
};

export default async function EditArticle({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>>;
}) {
  await requirePermission("articles.view");
  const { id } = await params;
  const sp = await searchParams;
  const db = await supabaseServer();
  const { data: article } = await db.from("articles").select("*").eq("id", id).single();
  if (!article) notFound();
  const [{ data: categories }, { data: types }, { data: history }, { data: tags }, { data: sel }] = await Promise.all([
    db.from("categories").select("id,name").order("sort_order"),
    db.from("article_types").select("id,name").order("name"),
    db.from("article_reviews").select("*").eq("article_id", id).order("created_at", { ascending: false }),
    db.from("tags").select("id,name").is("archived_at", null).order("name"),
    db.from("article_tags").select("tag_id").eq("article_id", id),
  ]);
  return (
    <main style={{ padding: 24 }}>
      <h1>{article.headline || "Untitled"} <small>({article.status.replace("_", " ")})</small></h1>
      {sp.saved && <p role="status">Saved.</p>}
      {sp.moved && <p role="status">Status updated.</p>}
      {sp.error && <p role="alert">{sp.error === "denied" ? "You don't have permission to edit this." : sp.error === "invalid" ? "Please check the form." : sp.error}</p>}
      <ArticleForm action={saveArticle.bind(null, id)} categories={categories ?? []} types={types ?? []} article={article} tags={tags ?? []} selectedTags={(sel ?? []).map((t) => t.tag_id)}
        autosave={["draft", "revision_requested"].includes(article.status) ? autosaveArticle.bind(null, id) : undefined} />
      <h2>Actions</h2>
      {(MOVES[article.status] ?? []).map((m) => (
        <form key={m.to + m.label} action={transitionArticle.bind(null, id, m.to)} style={{ margin: "8px 0" }}>
          {m.needsComment && <input name="comment" placeholder="Comment (required)" required />}
          {m.schedule && <input name="schedule_at" type="datetime-local" required />}
          <button type="submit">{m.label}</button>
        </form>
      ))}
      <h2>History</h2>
      {history?.length ? <ul>{history.map((h) => (
        <li key={h.id}>{new Date(h.created_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}: {h.from_status ?? "new"} → {h.to_status}{h.comment ? `: ${h.comment}` : ""}</li>
      ))}</ul> : <p>No activity yet.</p>}
    </main>
  );
}
