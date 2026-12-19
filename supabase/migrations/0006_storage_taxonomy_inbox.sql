-- VoicePoint Media | Migration 0006 | storage policies, safe category delete, inbox notes

create policy "public read media" on storage.objects for select using (bucket_id = 'media');
create policy "staff upload media" on storage.objects for insert
  with check (bucket_id = 'media' and public.has_permission('media.upload'));
create policy "staff delete media" on storage.objects for delete
  using (bucket_id = 'media' and public.has_permission('media.delete'));

-- Delete a category only if empty, or move its articles to another category first (atomic).
create or replace function delete_category(p_id uuid, p_reassign uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare n int; kids int;
begin
  if not has_permission('categories.delete') then raise exception 'Permission denied'; end if;
  select count(*) into kids from categories where parent_id = p_id;
  if kids > 0 then raise exception 'Move or delete its % subcategories first', kids; end if;
  select count(*) into n from articles where primary_category_id = p_id;
  if n > 0 and p_reassign is null then
    raise exception 'This category has % articles. Choose a category to move them to.', n; end if;
  if p_reassign = p_id then raise exception 'Choose a different category'; end if;
  if n > 0 then
    perform set_config('app.transition','on', true);
    update articles set primary_category_id = p_reassign where primary_category_id = p_id;
  end if;
  update navigation_items set category_id = null where category_id = p_id;
  perform write_audit('category.delete','category',p_id::text,
    (select to_jsonb(c) from categories c where id = p_id), jsonb_build_object('reassigned_to',p_reassign,'articles_moved',n));
  delete from categories where id = p_id;
end $$;

create or replace function add_submission_note(p_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not has_permission('tips.notes') then raise exception 'Permission denied'; end if;
  update submissions set internal_notes = internal_notes ||
    jsonb_build_array(jsonb_build_object('by', auth.uid(), 'at', now(), 'note', left(p_note, 2000)))
  where id = p_id;
end $$;

create or replace function assign_submission(p_id uuid, p_to uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not has_permission('tips.assign') then raise exception 'Permission denied'; end if;
  update submissions set assigned_to = p_to, status = case when status = 'new' then 'assigned' else status end where id = p_id;
end $$;
