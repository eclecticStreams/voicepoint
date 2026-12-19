import RichEditor from "./RichEditor";
import AutoSave from "./AutoSave";

type Opt = { id: string; name: string };
export default function ArticleForm({ action, categories, types, article, tags = [], selectedTags = [], autosave }: {
  action: (fd: FormData) => Promise<void>; categories: Opt[]; types: Opt[]; article?: any;
  tags?: Opt[]; selectedTags?: string[]; autosave?: (fd: FormData) => Promise<{ ok: boolean }>;
}) {
  return (
    <form action={action} style={{ display: "grid", gap: 12, maxWidth: 720 }}>
      <input name="headline" placeholder="Headline" defaultValue={article?.headline} required maxLength={200} />
      <textarea name="summary" placeholder="Summary" defaultValue={article?.summary ?? ""} maxLength={500} />
      <select name="primary_category_id" defaultValue={article?.primary_category_id ?? ""} required>
        <option value="" disabled>Category</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select name="article_type_id" defaultValue={article?.article_type_id ?? ""} required>
        <option value="" disabled>Article type</option>
        {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <input name="featured_image_url" type="url" placeholder="Featured image URL (copy from Media library)" defaultValue={article?.featured_image_url ?? ""} />
      <input name="image_caption" placeholder="Image caption" defaultValue={article?.image_caption ?? ""} />
      <input name="image_credit" placeholder="Image credit" defaultValue={article?.image_credit ?? ""} />
      {tags.length > 0 && (
        <fieldset><legend>Tags</legend>
          {tags.map((t) => <label key={t.id} style={{ marginRight: 12 }}><input type="checkbox" name="tag_ids" value={t.id} defaultChecked={selectedTags.includes(t.id)} /> {t.name}</label>)}
        </fieldset>
      )}
      <RichEditor initial={article?.body} />
      {autosave && <AutoSave save={autosave} />}
      <button type="submit">Save draft</button>
    </form>
  );
}
