-- VoicePoint Media | Migration 0008 | Owner Console: whitelisted settings, brand uploads, versioned pages

-- Settings can no longer be written row-by-row. Every write goes through save_settings(), which
-- whitelists keys, validates values and applies the right permission per area.
drop policy "staff manage settings" on site_settings;
create policy "staff read settings" on site_settings for select using (has_permission('settings.view'));

create or replace function save_settings(p_values jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; v jsonb; txt text; need text; num numeric; before jsonb := '{}'; after jsonb := '{}';
  allowed text[] := array[
    'general.site_name','general.tagline','general.description','general.contact_email','general.editorial_email',
    'general.advertising_email','general.phone','general.address','general.country','general.timezone',
    'general.language','general.copyright','general.footer_description',
    'brand.brand_name','brand.short_name','brand.primary_color','brand.secondary_color','brand.accent_color',
    'brand.background_color','brand.text_color','brand.heading_font','brand.body_font',
    'brand.logo_primary','brand.favicon','brand.share_image',
    'appearance.border_radius','appearance.reading_width','appearance.base_font_size',
    'seo.default_title','seo.default_description','seo.index_site','seo.google_verification',
    'social.facebook','social.instagram','social.x','social.youtube','social.tiktok','social.linkedin','social.whatsapp'];
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  for k, v in select key, value from jsonb_each(p_values) loop
    if not (k = any(allowed)) then raise exception 'Unknown setting: %', k; end if;
    need := case split_part(k, '.', 1)
      when 'brand' then 'settings.edit_brand' when 'seo' then 'settings.edit_seo'
      when 'social' then 'settings.edit_social' else 'settings.edit_general' end;
    if not has_permission(need) then raise exception 'Permission denied for %', k; end if;
    txt := case jsonb_typeof(v) when 'string' then v #>> '{}' else null end;
    if txt is not null and length(txt) > 500 then raise exception 'Value too long for %', k; end if;
    if k like '%\_color' and (txt is null or txt !~ '^#[0-9a-fA-F]{6}$') then raise exception 'Invalid colour for %', k; end if;
    if k like '%\_font' and (txt is null or txt !~ '^[A-Za-z0-9 ]{2,40}$') then raise exception 'Invalid font for %', k; end if;
    if (k like 'social.%' or k in ('brand.logo_primary','brand.favicon','brand.share_image'))
       and coalesce(txt,'') <> '' and txt !~ '^(https://[^\s"''<>]+|/[^\s"''<>]*)$' then raise exception 'Invalid link for %', k; end if;
    if k like '%\_email' and coalesce(txt,'') <> '' and txt !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Invalid email for %', k; end if;
    if k = 'general.timezone' and not exists (select 1 from pg_timezone_names where name = txt) then raise exception 'Unknown time zone'; end if;
    if k = 'seo.google_verification' and coalesce(txt,'') <> '' and txt !~ '^[A-Za-z0-9_-]{10,100}$' then raise exception 'Invalid verification code'; end if;
    if k = 'seo.index_site' and jsonb_typeof(v) <> 'boolean' then raise exception 'Invalid value for %', k; end if;
    if k in ('appearance.border_radius','appearance.reading_width','appearance.base_font_size') then
      if jsonb_typeof(v) <> 'number' then raise exception 'Invalid number for %', k; end if;
      num := (v #>> '{}')::numeric;
      if (k = 'appearance.border_radius' and num not between 0 and 24) or (k = 'appearance.reading_width' and num not between 480 and 960)
         or (k = 'appearance.base_font_size' and num not between 14 and 22) then raise exception 'Out of range: %', k; end if;
    end if;
    before := before || jsonb_build_object(k, (select value from site_settings where key = k));
    insert into site_settings (key, value, is_public, updated_by, updated_at) values (k, v, true, auth.uid(), now())
      on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
    after := after || jsonb_build_object(k, v);
  end loop;
  perform write_audit('settings.update', 'settings', null, before, after);
end $$;

create policy "owner upload brand" on storage.objects for insert
  with check (bucket_id = 'media' and name like 'brand/%' and public.has_permission('settings.edit_brand'));

-- Pages: writes go through functions so every save keeps the previous version.
drop policy "edit pages" on pages;
drop policy "page versions" on page_versions;
create policy "staff read page versions" on page_versions for select using (has_permission('settings.view'));

create or replace function create_page(p_title text, p_slug text, p_kind text) returns uuid
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not has_permission('settings.edit_legal') then raise exception 'Permission denied'; end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 60 then raise exception 'Slug may use lowercase letters, numbers and hyphens only'; end if;
  if p_kind not in ('static','policy','campaign','landing') then raise exception 'Invalid page type'; end if;
  insert into pages (title, slug, kind, updated_by) values (trim(p_title), p_slug, p_kind, auth.uid()) returning id into pid;
  perform write_audit('page.create', 'page', pid::text, null, jsonb_build_object('slug', p_slug));
  return pid;
end $$;

create or replace function save_page(p_id uuid, p_title text, p_body jsonb, p_status text, p_effective date, p_seo_title text, p_seo_desc text)
returns void language plpgsql security definer set search_path = public as $$
declare old pages;
begin
  if not has_permission('settings.edit_legal') then raise exception 'Permission denied'; end if;
  if p_status not in ('draft','published','archived') then raise exception 'Invalid status'; end if;
  select * into old from pages where id = p_id for update;
  if not found then raise exception 'Page not found'; end if;
  insert into page_versions (page_id, body, edited_by) values (p_id, old.body, auth.uid());
  update pages set title = trim(p_title), body = p_body, status = p_status, effective_date = p_effective,
    seo_title = nullif(left(p_seo_title, 70), ''), seo_description = nullif(left(p_seo_desc, 160), ''),
    updated_by = auth.uid(), updated_at = now() where id = p_id;
  perform write_audit('page.save', 'page', p_id::text, jsonb_build_object('status', old.status, 'title', old.title), jsonb_build_object('status', p_status, 'title', p_title));
end $$;
