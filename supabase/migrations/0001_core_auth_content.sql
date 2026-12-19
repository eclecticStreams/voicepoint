-- VoicePoint Media | Migration 0001 | Phase 1: auth, dynamic RBAC, core content, settings
-- Run in Supabase SQL editor or via `supabase db push`.

create extension if not exists "pgcrypto";

-- ───────── Enums ─────────
create type article_status as enum
  ('draft','submitted','in_review','revision_requested','approved','scheduled','published','archived','withdrawn');
create type account_status as enum ('invited','active','suspended','deactivated');

-- ───────── Departments & team positions (separate from roles) ─────────
create table departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);
create table team_positions (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  department_id uuid references departments(id) on delete set null,
  sort_order int not null default 0
);

-- ───────── Profiles ─────────
create table profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null,
  username text unique,
  email text not null,
  avatar_url text,
  bio text,
  position_id uuid references team_positions(id) on delete set null,
  department_id uuid references departments(id) on delete set null,
  social_links jsonb not null default '{}',
  status account_status not null default 'invited',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────── Dynamic roles & permissions ─────────
create table roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_system boolean not null default false,   -- seeded roles
  is_protected boolean not null default false, -- Owner: cannot be edited/deactivated
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table permissions (
  key text primary key,            -- e.g. 'articles.publish'
  group_name text not null,
  description text not null
);
create table role_permissions (
  role_id uuid not null references roles(id) on delete cascade,
  permission_key text not null references permissions(key) on delete cascade,
  primary key (role_id, permission_key)
);
-- A user can hold roles globally (category_id null) or scoped to one category
create table categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references categories(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  seo_title text,
  seo_description text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create table user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  role_id uuid not null references roles(id) on delete restrict,
  category_id uuid references categories(id) on delete cascade,
  assigned_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create unique index user_roles_unique on user_roles
  (user_id, role_id, coalesce(category_id, '00000000-0000-0000-0000-000000000000'));

-- ───────── Content ─────────
create table article_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  is_active boolean not null default true
);
create table tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  archived_at timestamptz
);
create table articles (
  id uuid primary key default gen_random_uuid(),
  headline text not null,
  slug text not null unique,
  summary text,
  body jsonb not null default '{}',            -- rich-text document (e.g. TipTap JSON)
  article_type_id uuid references article_types(id),
  primary_category_id uuid references categories(id) on delete restrict,
  author_id uuid references profiles(id) on delete set null,
  created_by uuid references profiles(id) on delete set null,
  featured_image_url text,
  image_caption text,
  image_credit text,
  status article_status not null default 'draft',
  scheduled_at timestamptz,
  published_at timestamptz,
  seo_title text,
  seo_description text,
  canonical_url text,
  correction_notice text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index articles_public_idx on articles (published_at desc) where status = 'published';
create index articles_category_idx on articles (primary_category_id);
create index articles_search_idx on articles using gin
  (to_tsvector('english', headline || ' ' || coalesce(summary,'')));
create table article_tags (
  article_id uuid references articles(id) on delete cascade,
  tag_id uuid references tags(id) on delete cascade,
  primary key (article_id, tag_id)
);
create table article_reviews (   -- workflow history: status changes, decisions, comments
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references articles(id) on delete cascade,
  actor_id uuid references profiles(id),
  from_status article_status,
  to_status article_status not null,
  comment text,
  created_at timestamptz not null default now()
);

-- ───────── Settings & audit ─────────
create table site_settings (
  key text primary key,            -- 'brand.primary_color', 'general.timezone', ...
  value jsonb not null,
  is_public boolean not null default true,  -- secrets never go here
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);
create table activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references profiles(id),
  action text not null,
  resource_type text,
  resource_id text,
  before_value jsonb,
  after_value jsonb,
  result text not null default 'success',
  created_at timestamptz not null default now()
);

-- ───────── Permission helper functions (used by RLS and server code) ─────────
create or replace function has_permission(p_key text, p_category uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from user_roles ur
    join roles r on r.id = ur.role_id and r.is_active
    join role_permissions rp on rp.role_id = r.id
    join profiles p on p.id = ur.user_id and p.status = 'active'
    where ur.user_id = auth.uid()
      and rp.permission_key = p_key
      and (ur.category_id is null or ur.category_id = p_category)
  );
$$;

-- ───────── Guard rails ─────────
create or replace function protect_owner_role() returns trigger language plpgsql as $$
begin
  if old.is_protected and (tg_op = 'DELETE' or new.is_active = false or new.name <> old.name) then
    raise exception 'The Owner role is protected';
  end if;
  return coalesce(new, old);
end $$;
create trigger trg_protect_owner before update or delete on roles
  for each row execute function protect_owner_role();

create or replace function keep_last_owner() returns trigger language plpgsql as $$
declare owner_id uuid; remaining int;
begin
  select id into owner_id from roles where is_protected limit 1;
  if old.role_id = owner_id then
    select count(*) into remaining from user_roles where role_id = owner_id and id <> old.id;
    if remaining = 0 then raise exception 'Cannot remove the last Owner'; end if;
  end if;
  return old;
end $$;
create trigger trg_last_owner before delete on user_roles
  for each row execute function keep_last_owner();

-- Block privilege escalation: assigner must hold every permission of the role being granted
create or replace function block_escalation() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  if exists (
    select 1 from role_permissions rp
    where rp.role_id = new.role_id
      and not has_permission(rp.permission_key)
  ) and not has_permission('roles.manage') then
    raise exception 'You cannot assign permissions you do not hold';
  end if;
  if new.user_id = auth.uid() then
    raise exception 'You cannot change your own roles';
  end if;
  new.assigned_by := auth.uid();
  return new;
end $$;
create trigger trg_block_escalation before insert on user_roles
  for each row when (auth.uid() is not null) execute function block_escalation();

-- ───────── Row Level Security ─────────
alter table profiles enable row level security;
alter table roles enable row level security;
alter table permissions enable row level security;
alter table role_permissions enable row level security;
alter table user_roles enable row level security;
alter table categories enable row level security;
alter table article_types enable row level security;
alter table tags enable row level security;
alter table articles enable row level security;
alter table article_tags enable row level security;
alter table article_reviews enable row level security;
alter table site_settings enable row level security;
alter table activity_logs enable row level security;
alter table departments enable row level security;
alter table team_positions enable row level security;

-- Public reads (published/visible content only)
create policy "public reads published articles" on articles for select
  using (status = 'published' and published_at <= now());
create policy "public reads visible categories" on categories for select
  using (is_visible and archived_at is null);
create policy "public reads active types" on article_types for select using (is_active);
create policy "public reads tags" on tags for select using (archived_at is null);
create policy "public reads public settings" on site_settings for select using (is_public);
create policy "public reads positions" on team_positions for select using (true);
create policy "public reads departments" on departments for select using (true);
create policy "public reads active profiles" on profiles for select using (status = 'active');

-- Staff access
create policy "staff read all articles" on articles for select
  using (has_permission('articles.view', primary_category_id));
create policy "staff create articles" on articles for insert
  with check (has_permission('articles.create', primary_category_id) and created_by = auth.uid());
create policy "staff edit articles" on articles for update
  using (
    (created_by = auth.uid() and has_permission('articles.edit_own', primary_category_id) and status in ('draft','revision_requested'))
    or has_permission('articles.edit_all', primary_category_id)
  );
create policy "staff delete drafts" on articles for delete
  using (created_by = auth.uid() and status = 'draft' and has_permission('articles.delete_own_drafts'))
  ;
create policy "staff manage categories" on categories for all
  using (has_permission('categories.edit')) with check (has_permission('categories.create'));
create policy "staff manage tags" on tags for all using (has_permission('tags.manage'));
create policy "staff manage types" on article_types for all using (has_permission('article_types.manage'));
create policy "staff manage settings" on site_settings for all
  using (has_permission('settings.edit_general')) with check (has_permission('settings.edit_general'));
create policy "staff read reviews" on article_reviews for select using (has_permission('articles.view'));
create policy "staff read roles" on roles for select using (auth.uid() is not null);
create policy "staff read permissions" on permissions for select using (auth.uid() is not null);
create policy "staff read role perms" on role_permissions for select using (auth.uid() is not null);
create policy "manage roles" on roles for all using (has_permission('roles.manage'));
create policy "manage role perms" on role_permissions for all using (has_permission('permissions.manage'));
create policy "read own or all assignments" on user_roles for select
  using (user_id = auth.uid() or has_permission('users.view'));
create policy "assign roles" on user_roles for insert with check (has_permission('users.assign_roles'));
create policy "remove roles" on user_roles for delete using (has_permission('users.assign_roles'));
create policy "own profile" on profiles for select using (id = auth.uid());
create policy "staff view profiles" on profiles for select using (has_permission('users.view'));
create policy "edit own profile" on profiles for update using (id = auth.uid());
create policy "staff edit profiles" on profiles for update using (has_permission('users.edit'));
create policy "view audit logs" on activity_logs for select using (has_permission('audit.view'));
-- activity_logs: no insert/update/delete policies → writable only via service role / security-definer functions
