-- VoicePoint Media | Migration 0004 | Editorial workflow: guarded transitions, audit, scheduled publishing

-- Status may only change through transition_article() (or the scheduler).
create or replace function guard_article_status() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' and new.status <> 'draft'
     and coalesce(current_setting('app.transition', true),'') <> 'on' then
    raise exception 'New articles must start as draft';
  end if;
  if tg_op = 'UPDATE' and new.status <> old.status
     and coalesce(current_setting('app.transition', true),'') <> 'on' then
    raise exception 'Use transition_article() to change status';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger trg_guard_status before insert or update on articles
  for each row execute function guard_article_status();

create or replace function write_audit(p_action text, p_type text, p_id text, p_before jsonb, p_after jsonb)
returns void language sql security definer set search_path = public as $$
  insert into activity_logs (actor_id, action, resource_type, resource_id, before_value, after_value)
  values (auth.uid(), p_action, p_type, p_id, p_before, p_after);
$$;

create or replace function transition_article(p_article uuid, p_to article_status, p_comment text default null, p_schedule_at timestamptz default null)
returns articles language plpgsql security definer set search_path = public as $$
declare a articles; need text; old_status article_status;
begin
  select * into a from articles where id = p_article for update;
  if not found then raise exception 'Article not found'; end if;

  -- legal moves and the permission each one requires
  need := case
    when a.status in ('draft','revision_requested') and p_to = 'submitted' then 'articles.submit'
    when a.status = 'submitted' and p_to = 'in_review' then 'articles.review'
    when a.status = 'in_review' and p_to = 'approved' then 'articles.approve'
    when a.status = 'in_review' and p_to = 'revision_requested' then 'articles.review'
    when a.status = 'approved' and p_to = 'published' then 'articles.publish'
    when a.status = 'approved' and p_to = 'scheduled' then 'articles.schedule'
    when a.status = 'scheduled' and p_to = 'approved' then 'articles.schedule'
    when a.status = 'published' and p_to = 'archived' then 'articles.archive'
    when a.status = 'published' and p_to = 'withdrawn' then 'articles.withdraw'
    else null end;
  if need is null then raise exception 'Illegal transition % -> %', a.status, p_to; end if;
  if not has_permission(need, a.primary_category_id) then raise exception 'Permission denied: %', need; end if;
  if p_to = 'submitted' and a.created_by <> auth.uid() and not has_permission('articles.edit_all', a.primary_category_id) then
    raise exception 'Only the author or an editor can submit this article'; end if;
  if p_to in ('revision_requested','withdrawn') and coalesce(trim(p_comment),'') = '' then
    raise exception 'A comment is required'; end if;
  if p_to = 'scheduled' and (p_schedule_at is null or p_schedule_at <= now()) then
    raise exception 'Schedule time must be in the future'; end if;
  if p_to in ('submitted','published','scheduled') and (a.headline = '' or a.primary_category_id is null or a.article_type_id is null) then
    raise exception 'Headline, category and article type are required'; end if;

  old_status := a.status;
  perform set_config('app.transition','on', true);
  update articles set status = p_to,
    scheduled_at = case when p_to = 'scheduled' then p_schedule_at else null end,
    published_at = case when p_to = 'published' then now() else published_at end
  where id = p_article returning * into a;

  insert into article_reviews (article_id, actor_id, from_status, to_status, comment)
    values (p_article, auth.uid(), old_status, p_to, p_comment);
  perform write_audit('article.'||p_to, 'article', p_article::text, null, jsonb_build_object('status', p_to));
  return a;
end $$;

-- Called by a cron job (Vercel Cron -> service role, or pg_cron) every minute.
create or replace function publish_due_articles() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform set_config('app.transition','on', true);
  with due as (
    update articles set status = 'published', published_at = now()
    where status = 'scheduled' and scheduled_at <= now() returning id
  ), logged as (
    insert into article_reviews (article_id, to_status, from_status, comment)
    select id, 'published', 'scheduled', 'Scheduled publication' from due returning 1
  ) select count(*) into n from due;
  return n;
end $$;
revoke all on function publish_due_articles() from public, anon, authenticated;

-- Reviews are visible to the article's creator too
create policy "creator reads own reviews" on article_reviews for select
  using (exists (select 1 from articles a where a.id = article_id and a.created_by = auth.uid()));
create policy "creator reads own articles" on articles for select using (created_by = auth.uid());
