-- VoicePoint Media: ALL migrations 0001 to 0010 in order. Paste into Supabase SQL Editor and Run.
-- Enable the pg_cron extension (Database > Extensions) BEFORE running, or the last step fails.

-- ===== 0001_core_auth_content.sql =====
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

-- ===== 0002_seed_roles_permissions.sql =====
-- VoicePoint Media | Migration 0002 | Seed permissions, roles, article types, defaults

insert into permissions (key, group_name, description) values
 ('dashboard.view','Dashboard','View dashboard'),
 ('analytics.view','Dashboard','View analytics'),
 ('activity.view','Dashboard','View activity logs'),
 ('articles.view','Articles','View articles'),
 ('articles.create','Articles','Create articles'),
 ('articles.edit_own','Articles','Edit own articles'),
 ('articles.edit_all','Articles','Edit all articles'),
 ('articles.delete_own_drafts','Articles','Delete own drafts'),
 ('articles.delete','Articles','Delete articles'),
 ('articles.submit','Articles','Submit articles'),
 ('articles.review','Articles','Review submissions'),
 ('articles.approve','Articles','Approve articles'),
 ('articles.publish','Articles','Publish articles'),
 ('articles.schedule','Articles','Schedule articles'),
 ('articles.archive','Articles','Archive articles'),
 ('articles.withdraw','Articles','Withdraw articles'),
 ('articles.corrections','Articles','Manage corrections'),
 ('media.view','Media','View media'),
 ('media.upload','Media','Upload media'),
 ('media.edit','Media','Edit media'),
 ('media.delete','Media','Delete media'),
 ('media.credits','Media','Manage media credits'),
 ('categories.view','Categories','View categories'),
 ('categories.create','Categories','Create categories'),
 ('categories.edit','Categories','Edit categories'),
 ('categories.archive','Categories','Archive categories'),
 ('categories.delete','Categories','Delete categories'),
 ('tags.manage','Categories','Manage tags'),
 ('article_types.manage','Categories','Manage article types'),
 ('homepage.view','Homepage','View homepage manager'),
 ('homepage.lead','Homepage','Manage lead story'),
 ('homepage.top','Homepage','Manage top stories'),
 ('homepage.sections','Homepage','Manage homepage sections'),
 ('homepage.publish','Homepage','Publish homepage changes'),
 ('users.view','Users','View users'),
 ('users.invite','Users','Invite users'),
 ('users.edit','Users','Edit users'),
 ('users.assign_roles','Users','Assign roles'),
 ('users.suspend','Users','Suspend users'),
 ('users.restore','Users','Restore users'),
 ('settings.view','Settings','View settings'),
 ('settings.edit_general','Settings','Edit general settings'),
 ('settings.edit_brand','Settings','Edit brand identity'),
 ('settings.edit_navigation','Settings','Edit navigation'),
 ('settings.edit_homepage','Settings','Edit homepage settings'),
 ('settings.edit_seo','Settings','Edit SEO settings'),
 ('settings.edit_social','Settings','Edit social links'),
 ('settings.edit_legal','Settings','Edit legal pages'),
 ('settings.integrations','Settings','Manage integrations'),
 ('tips.view','News tips','View tips'),
 ('tips.assign','News tips','Assign tips'),
 ('tips.status','News tips','Update tip status'),
 ('tips.notes','News tips','Add internal notes'),
 ('tips.archive','News tips','Archive tips'),
 ('roles.manage','Advanced','Manage roles'),
 ('permissions.manage','Advanced','Manage permissions'),
 ('system.manage','Advanced','Manage system configuration'),
 ('audit.view','Advanced','View audit logs'),
 ('backups.manage','Advanced','Manage backups'),
 ('security.manage','Advanced','Manage security settings');

insert into roles (name, description, is_system, is_protected) values
 ('Owner','Full control of the publication',true,true),
 ('Administrator','Manages site, users and content',true,false),
 ('Managing Editor','Oversees all editorial output',true,false),
 ('Editor','Reviews, approves and publishes articles',true,false),
 ('Reporter','Writes and submits articles',true,false),
 ('Contributor','Submits drafts for review',true,false);

-- Owner: everything
insert into role_permissions select r.id, p.key from roles r, permissions p where r.name = 'Owner';
-- Administrator: everything except security/backups/system
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Administrator' and p.key not in ('system.manage','backups.manage','security.manage');
-- Managing Editor
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Managing Editor' and (p.group_name in ('Articles','Media','Homepage','News tips')
   or p.key in ('dashboard.view','analytics.view','categories.view','categories.edit','tags.manage','article_types.manage','users.view'));
-- Editor
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Editor' and p.key in ('dashboard.view','articles.view','articles.create','articles.edit_own','articles.edit_all',
   'articles.review','articles.approve','articles.publish','articles.schedule','articles.corrections','media.view','media.upload','media.edit','categories.view','tags.manage','tips.view');
-- Reporter
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Reporter' and p.key in ('dashboard.view','articles.view','articles.create','articles.edit_own','articles.delete_own_drafts','articles.submit','media.view','media.upload','categories.view');
-- Contributor
insert into role_permissions select r.id, p.key from roles r, permissions p
 where r.name = 'Contributor' and p.key in ('dashboard.view','articles.create','articles.edit_own','articles.submit','media.view','categories.view');

insert into article_types (name, slug) values
 ('News Report','news-report'),('Feature','feature'),('Interview','interview'),
 ('Investigative Report','investigative-report'),('Explainer','explainer'),('Opinion','opinion'),
 ('Editorial','editorial'),('Analysis','analysis'),('Live Update','live-update');

insert into categories (name, slug, sort_order) values
 ('Nigeria','nigeria',1),('International','international',2),('Politics','politics',3),
 ('Business and Economy','business-economy',4),('Community','community',5),('Education','education',6),
 ('Entertainment','entertainment',7),('Sports','sports',8),('Technology','technology',9),
 ('Health','health',10),('Opinion','opinion',11);

insert into site_settings (key, value) values
 ('general.site_name','"VoicePoint Media"'),
 ('general.timezone','"Africa/Lagos"'),
 ('general.country','"Nigeria"'),
 ('general.language','"en"'),
 ('brand.primary_color','"#1F3A5F"'),
 ('brand.heading_font','"Source Serif 4"'),
 ('brand.body_font','"Inter"');
-- Create the first Owner with supabase/bootstrap_owner.sql (it also creates the required profile row).

-- ===== 0003_media_homepage_nav_pages_tips.sql =====
-- VoicePoint Media | Migration 0003 | media, homepage, navigation, pages, tips, storage

create table media_assets (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  width int, height int,
  alt_text text, caption text, credit text,
  uploaded_by uuid references profiles(id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
create table videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  description text,
  thumbnail_url text,
  category_id uuid references categories(id) on delete set null,
  is_featured boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table homepage_sections (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  heading text not null,
  description text,
  category_id uuid references categories(id) on delete set null,
  layout text not null default 'list',
  item_limit int not null default 5 check (item_limit between 1 and 24),
  mode text not null default 'auto' check (mode in ('auto','manual')),
  link_url text,
  sort_order int not null default 0,
  is_enabled boolean not null default true
);
create table homepage_section_items (
  section_id uuid references homepage_sections(id) on delete cascade,
  article_id uuid references articles(id) on delete cascade,
  sort_order int not null default 0,
  primary key (section_id, article_id)
);
create table breaking_news (
  id uuid primary key default gen_random_uuid(),
  headline text not null,
  article_id uuid references articles(id) on delete set null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  priority int not null default 0,
  is_active boolean not null default true
);

create table navigation_menus (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,           -- main, footer, mobile, utility
  name text not null
);
create table navigation_items (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references navigation_menus(id) on delete cascade,
  parent_id uuid references navigation_items(id) on delete cascade,
  label text not null,
  url text, category_id uuid references categories(id) on delete set null,
  page_id uuid,
  sort_order int not null default 0,
  is_enabled boolean not null default true
);

create table pages (
  id uuid primary key default gen_random_uuid(),
  title text not null, slug text not null unique,
  kind text not null default 'static',   -- static, policy, campaign, landing
  body jsonb not null default '{}',
  seo_title text, seo_description text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  effective_date date,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);
alter table navigation_items add constraint nav_page_fk foreign key (page_id) references pages(id) on delete set null;
create table page_versions (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references pages(id) on delete cascade,
  body jsonb not null, edited_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

create type enquiry_kind as enum ('news_tip','general','press_release','advertising','partnership','correction','complaint');
create table submissions (   -- news tips and enquiries share one inbox
  id uuid primary key default gen_random_uuid(),
  kind enquiry_kind not null,
  name text, email text, phone text,
  subject text not null check (char_length(subject) <= 200),
  message text not null check (char_length(message) <= 5000),
  location text, links text[],
  consent boolean not null check (consent),
  status text not null default 'new' check (status in ('new','assigned','in_progress','resolved','archived')),
  assigned_to uuid references profiles(id) on delete set null,
  internal_notes jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create table submission_attachments (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references submissions(id) on delete cascade,
  storage_path text not null, mime_type text not null, size_bytes bigint not null
);

-- RLS
alter table media_assets enable row level security;
alter table videos enable row level security;
alter table homepage_sections enable row level security;
alter table homepage_section_items enable row level security;
alter table breaking_news enable row level security;
alter table navigation_menus enable row level security;
alter table navigation_items enable row level security;
alter table pages enable row level security;
alter table page_versions enable row level security;
alter table submissions enable row level security;
alter table submission_attachments enable row level security;

create policy "public media" on media_assets for select using (archived_at is null);
create policy "upload media" on media_assets for insert with check (has_permission('media.upload') and uploaded_by = auth.uid());
create policy "edit media" on media_assets for update using (has_permission('media.edit'));
create policy "delete media" on media_assets for delete using (has_permission('media.delete'));

create policy "public videos" on videos for select using (published_at <= now());
create policy "manage videos" on videos for all using (has_permission('homepage.sections'));

create policy "public sections" on homepage_sections for select using (is_enabled);
create policy "manage sections" on homepage_sections for all using (has_permission('homepage.sections'));
create policy "public section items" on homepage_section_items for select using (true);
create policy "manage section items" on homepage_section_items for all using (has_permission('homepage.top'));
create policy "public breaking" on breaking_news for select
  using (is_active and starts_at <= now() and (expires_at is null or expires_at > now()));
create policy "manage breaking" on breaking_news for all using (has_permission('articles.publish'));

create policy "public menus" on navigation_menus for select using (true);
create policy "public nav" on navigation_items for select using (is_enabled);
create policy "manage menus" on navigation_menus for all using (has_permission('settings.edit_navigation'));
create policy "manage nav" on navigation_items for all using (has_permission('settings.edit_navigation'));

create policy "public pages" on pages for select using (status = 'published');
create policy "staff read pages" on pages for select using (has_permission('settings.view'));
create policy "edit pages" on pages for all using (has_permission('settings.edit_legal'));
create policy "page versions" on page_versions for all using (has_permission('settings.edit_legal'));

-- Submissions: public may INSERT only; nobody public can read. Staff read via permission.
create policy "anyone submits" on submissions for insert with check (status = 'new' and assigned_to is null);
create policy "staff read tips" on submissions for select using (has_permission('tips.view'));
create policy "staff update tips" on submissions for update using (has_permission('tips.status'));
create policy "staff read attachments" on submission_attachments for select using (has_permission('tips.view'));

-- Storage buckets
insert into storage.buckets (id, name, public) values ('media','media',true), ('tips','tips',false)
  on conflict do nothing;

-- Seed
insert into navigation_menus (key, name) values ('main','Main Navigation'),('footer','Footer Navigation'),('mobile','Mobile Navigation'),('utility','Utility Navigation');
insert into homepage_sections (key, heading, sort_order, item_limit, layout) values
 ('lead','Lead Story',1,1,'hero'),('top','Top Stories',2,4,'grid'),('latest','Latest News',3,10,'list'),
 ('picks','Editor''s Picks',4,4,'list'),('videos','Video',5,4,'grid');
insert into homepage_sections (key, heading, category_id, sort_order, layout)
 select 'cat-'||slug, name, id, 10+sort_order, 'list' from categories;
insert into pages (title, slug, kind, status) values
 ('About VoicePoint Media','about','static','draft'),('Editorial Policy','editorial-policy','policy','draft'),
 ('Corrections Policy','corrections-policy','policy','draft'),('Privacy Policy','privacy-policy','policy','draft'),
 ('Terms of Use','terms','policy','draft'),('Cookie Policy','cookie-policy','policy','draft');

-- ===== 0004_editorial_workflow.sql =====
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

-- ===== 0005_seed_navigation.sql =====
-- VoicePoint Media | Migration 0005 | Default menus (editable later in the Owner Console)
insert into navigation_items (menu_id, label, category_id, sort_order)
select m.id, c.name, c.id, c.sort_order
from navigation_menus m, categories c
where m.key = 'main' and c.slug in ('nigeria','international','politics','business-economy','sports','opinion');

insert into navigation_items (menu_id, label, page_id, sort_order)
select m.id, p.title, p.id, row_number() over (order by p.title)
from navigation_menus m, pages p
where m.key = 'footer' and p.slug in ('about','editorial-policy','corrections-policy','privacy-policy','terms','cookie-policy');

-- ===== 0006_storage_taxonomy_inbox.sql =====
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

-- ===== 0007_users_roles_tags.sql =====
-- VoicePoint Media | Migration 0007 | role manager, user lifecycle, article tag policies, audit triggers

-- True when the caller already holds EVERY permission the role contains.
create or replace function can_assign_role(p_role uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from role_permissions rp where rp.role_id = p_role and not has_permission(rp.permission_key));
$$;

-- Replaces the 0001 version: the old "roles.manage bypass" let an Administrator grant Owner.
create or replace function block_escalation() returns trigger language plpgsql security definer
set search_path = public as $$
begin
  if not can_assign_role(new.role_id) then
    raise exception 'You cannot assign a role containing permissions you do not hold';
  end if;
  if new.user_id = auth.uid() then raise exception 'You cannot change your own roles'; end if;
  new.assigned_by := auth.uid();
  return new;
end $$;

drop policy "remove roles" on user_roles;
create policy "remove roles" on user_roles for delete
  using (has_permission('users.assign_roles') and can_assign_role(role_id));

create or replace function create_role(p_name text, p_desc text, p_keys text[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare rid uuid; k text;
begin
  if not has_permission('roles.manage') then raise exception 'Permission denied'; end if;
  if length(trim(p_name)) < 2 then raise exception 'Role name is too short'; end if;
  foreach k in array coalesce(p_keys, '{}') loop
    if not has_permission(k) then raise exception 'You cannot grant a permission you do not hold: %', k; end if;
  end loop;
  insert into roles (name, description) values (trim(p_name), nullif(trim(p_desc), '')) returning id into rid;
  insert into role_permissions select rid, key from permissions where key = any(coalesce(p_keys, '{}'));
  perform write_audit('role.create', 'role', rid::text, null, jsonb_build_object('name', p_name, 'permissions', p_keys));
  return rid;
end $$;

create or replace function set_role_permissions(p_role uuid, p_keys text[]) returns void
language plpgsql security definer set search_path = public as $$
declare old_keys text[]; k text;
begin
  if not has_permission('roles.manage') then raise exception 'Permission denied'; end if;
  if (select is_protected from roles where id = p_role) then raise exception 'The Owner role is protected'; end if;
  select coalesce(array_agg(permission_key), '{}') into old_keys from role_permissions where role_id = p_role;
  -- every permission being added OR removed must be one the caller holds
  foreach k in array (select coalesce(array_agg(x), '{}') from (
      (select unnest(old_keys) as x except select unnest(coalesce(p_keys, '{}')))
      union
      (select unnest(coalesce(p_keys, '{}')) as x except select unnest(old_keys))) d) loop
    if not has_permission(k) then raise exception 'You cannot change a permission you do not hold: %', k; end if;
  end loop;
  delete from role_permissions where role_id = p_role;
  insert into role_permissions select p_role, key from permissions where key = any(coalesce(p_keys, '{}'));
  perform write_audit('role.permissions', 'role', p_role::text, to_jsonb(old_keys), to_jsonb(p_keys));
end $$;

create or replace function duplicate_role(p_role uuid, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare keys text[];
begin
  select coalesce(array_agg(permission_key), '{}') into keys from role_permissions where role_id = p_role;
  return create_role(p_name, 'Copy of ' || (select name from roles where id = p_role), keys);
end $$;

create or replace function set_role_active(p_role uuid, p_active boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not has_permission('roles.manage') or not can_assign_role(p_role) then raise exception 'Permission denied'; end if;
  update roles set is_active = p_active where id = p_role;  -- Owner protected by trigger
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
  update profiles set status = p_status, updated_at = now() where id = p_id;
  perform write_audit('user.' || p_status, 'user', p_id::text, null, jsonb_build_object('status', p_status));
end $$;

-- Called by an invited person after they set their password.
create or replace function activate_my_profile() returns void
language sql security definer set search_path = public as $$
  update profiles set status = 'active', updated_at = now() where id = auth.uid() and status = 'invited';
$$;

create or replace function audit_row() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform write_audit(tg_table_name || '.' || lower(tg_op), tg_table_name,
    (case when tg_op = 'DELETE' then old.id else new.id end)::text,
    case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
create trigger trg_audit_roles after insert or update or delete on roles for each row execute function audit_row();
create trigger trg_audit_user_roles after insert or update or delete on user_roles for each row execute function audit_row();

-- article_tags had RLS enabled in 0001 but no policies (so nothing could read or write it)
create policy "public reads tags of published" on article_tags for select
  using (exists (select 1 from articles a where a.id = article_id and a.status = 'published' and a.published_at <= now()));
create policy "staff read article tags" on article_tags for select using (exists (select 1 from articles a where a.id = article_id and has_permission('articles.view', a.primary_category_id)));
create policy "staff write article tags" on article_tags for all
  using (exists (select 1 from articles a where a.id = article_id and (
    (a.created_by = auth.uid() and a.status in ('draft','revision_requested')) or has_permission('articles.edit_all', a.primary_category_id))))
  with check (exists (select 1 from articles a where a.id = article_id and (
    (a.created_by = auth.uid() and a.status in ('draft','revision_requested')) or has_permission('articles.edit_all', a.primary_category_id))));

-- ===== 0008_owner_console.sql =====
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

-- ===== 0009_hardening_videos_analytics.sql =====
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

-- ===== 0010_schedule_publishing.sql =====
-- VoicePoint Media | Migration 0010 | Publish scheduled articles every minute inside Supabase.
-- Requires the pg_cron extension: enable it first under Database > Extensions.
-- (Vercel's free plan only allows daily cron jobs, so the schedule lives here instead.)
create extension if not exists pg_cron;
select cron.schedule('publish-due-articles', '* * * * *', $$select public.publish_due_articles()$$);

