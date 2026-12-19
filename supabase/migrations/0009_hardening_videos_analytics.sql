-- VoicePoint Media | Migration 0009 | security fixes, videos, rate limits, view counts, analytics id

-- ───── SECURITY FIX 1: public could read every staff email ─────
-- 0001 let anyone read all columns of active profiles. Limit anonymous readers to public columns.
revoke select on profiles from anon;
grant select (id, full_name, username, avatar_url, bio, position_id, department_id, social_links, status) on profiles to anon;

-- ───── SECURITY FIX 2: users could un-suspend themselves ─────
-- "edit own profile" allowed updating any column, including status. Status now changes only through
-- set_user_status() / activate_my_profile(), which raise a flag this trigger checks.
create or replace function guard_profile_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- service role and migrations
  if new.id <> old.id then raise exception 'Cannot change id'; end if;
  if new.status <> old.status and coalesce(current_setting('app.profile_admin', true), '') <> 'on' then
    raise exception 'Account status can only be changed by an administrator';
  end if;
  if new.email <> old.email then raise exception 'Email cannot be changed here'; end if;
  if (new.position_id is distinct from old.position_id or new.department_id is distinct from old.department_id)
     and not has_permission('users.edit') then
    raise exception 'Only user managers can change job title or department';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger trg_guard_profile before update on profiles for each row execute function guard_profile_update();

create or replace function activate_my_profile() returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.profile_admin', 'on', true);
  update profiles set status = 'active' where id = auth.uid() and status = 'invited';
end $$;

create or replace function set_user_status(p_id uuid, p_status account_status) returns void
language plpgsql security definer set search_path = public as $$
declare owner_role uuid; others int;
begin
  if p_id = auth.uid() then raise exception 'You cannot change your own account status'; end if;
  if exists (select 1 from user_roles ur where ur.user_id = p_id and not can_assign_role(ur.role_id)) then
    raise exception 'You cannot change a user who has higher privileges than you'; end if;
  if p_status in ('suspended', 'deactivated') then
    if not has_permission('users.suspend') then raise exception 'Permission denied'; end if;
    select id into owner_role from roles where is_protected limit 1;
    if exists (select 1 from user_roles where user_id = p_id and role_id = owner_role) then
      select count(*) into others from user_roles ur join profiles p on p.id = ur.user_id
        where ur.role_id = owner_role and p.status = 'active' and p.id <> p_id;
      if others = 0 then raise exception 'Cannot suspend the last active Owner'; end if;
    end if;
  elsif p_status = 'active' then
    if not has_permission('users.restore') then raise exception 'Permission denied'; end if;
  else raise exception 'Invalid status'; end if;
  perform set_config('app.profile_admin', 'on', true);
  update profiles set status = p_status where id = p_id;
  perform write_audit('user.' || p_status, 'user', p_id::text, null, jsonb_build_object('status', p_status));
end $$;

-- ───── Videos ─────
insert into permissions (key, group_name, description) values ('videos.manage', 'Media', 'Manage videos');
insert into role_permissions select r.id, 'videos.manage' from roles r where r.name in ('Owner', 'Administrator', 'Managing Editor', 'Editor');
drop policy "manage videos" on videos;
create policy "manage videos" on videos for all using (has_permission('videos.manage')) with check (has_permission('videos.manage'));
create policy "staff read all videos" on videos for select using (has_permission('videos.manage'));
insert into navigation_items (menu_id, label, url, sort_order) select id, 'Videos', '/videos', 20 from navigation_menus where key = 'main';

-- ───── Team positions and departments ─────
create policy "manage positions" on team_positions for all using (has_permission('users.edit')) with check (has_permission('users.edit'));
create policy "manage departments" on departments for all using (has_permission('users.edit')) with check (has_permission('users.edit'));
insert into departments (name) values ('Newsroom'), ('Sports'), ('Multimedia'), ('Business') on conflict do nothing;
insert into team_positions (title, sort_order) values
  ('Editor-in-Chief', 1), ('News Editor', 2), ('Investigative Editor', 3), ('Political Correspondent', 4),
  ('Sports Editor', 5), ('Photojournalist', 6), ('Multimedia Producer', 7) on conflict do nothing;

-- ───── Rate limiting (service role only; keys are salted hashes, never raw IPs) ─────
create table rate_limits (bucket text not null, key_hash text not null, created_at timestamptz not null default now());
create index rate_limits_lookup on rate_limits (bucket, key_hash, created_at);
alter table rate_limits enable row level security;   -- no policies: nobody but the service role
create or replace function rate_limit_hit(p_bucket text, p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if random() < 0.02 then delete from rate_limits where created_at < now() - interval '1 day'; end if;
  select count(*) into n from rate_limits where bucket = p_bucket and key_hash = p_key
    and created_at > now() - make_interval(secs => p_window_seconds);
  if n >= p_max then return false; end if;
  insert into rate_limits (bucket, key_hash) values (p_bucket, p_key);
  return true;
end $$;
revoke all on function rate_limit_hit(text, text, int, int) from public, anon, authenticated;

-- ───── First-party view counts (no personal data) ─────
create table article_view_daily (
  article_id uuid not null references articles(id) on delete cascade,
  day date not null, views int not null default 0, primary key (article_id, day));
alter table article_view_daily enable row level security;
create policy "staff read views" on article_view_daily for select using (has_permission('analytics.view'));
create or replace function record_view(p_article uuid) returns void language sql security definer set search_path = public as $$
  insert into article_view_daily (article_id, day, views)
  select id, (now() at time zone 'Africa/Lagos')::date, 1 from articles where id = p_article and status = 'published'
  on conflict (article_id, day) do update set views = article_view_daily.views + 1;
$$;
revoke all on function record_view(uuid) from public, anon, authenticated;
create or replace function most_read(p_days int, p_limit int) returns table (article_id uuid, views bigint)
language sql stable security definer set search_path = public as $$
  select v.article_id, sum(v.views)::bigint from article_view_daily v join articles a on a.id = v.article_id
  where a.status = 'published' and v.day >= (now() at time zone 'Africa/Lagos')::date - least(greatest(p_days, 1), 90)
  group by v.article_id order by 2 desc limit least(greatest(p_limit, 1), 24);
$$;
grant execute on function most_read(int, int) to anon, authenticated;
insert into homepage_sections (key, heading, sort_order, item_limit, layout) values ('most-read', 'Most Read', 6, 5, 'list') on conflict (key) do nothing;

-- ───── Analytics measurement ID (Integrations permission) ─────
create or replace function save_ga_id(p_id text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not has_permission('settings.integrations') then raise exception 'Permission denied'; end if;
  if coalesce(p_id, '') <> '' and p_id !~ '^G-[A-Z0-9]{6,12}$' then raise exception 'Use an ID like G-XXXXXXXXXX'; end if;
  insert into site_settings (key, value, updated_by) values ('analytics.ga_id', to_jsonb(coalesce(p_id, '')), auth.uid())
    on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  perform write_audit('settings.analytics', 'settings', 'analytics.ga_id', null, to_jsonb(p_id));
end $$;
