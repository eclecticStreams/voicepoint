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
