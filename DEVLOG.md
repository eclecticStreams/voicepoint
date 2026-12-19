# VoicePoint Media: Development Log

## Phase 1: Infrastructure (in progress)
**Done (written, NOT yet run against a live Supabase project):**
- 0001: schema for profiles, dynamic roles/permissions, category-scoped user_roles, categories, tags, article types, articles, review history, site_settings, activity_logs
- 0001: RLS on all tables; guards for protected Owner role, last-Owner removal, privilege escalation
- 0002: seed of 57 permissions, 6 roles, 9 article types, 11 categories, base settings

**Not yet done:** remaining tables (media, videos, homepage, navigation, pages, news tips, etc.), Next.js scaffold, auth flow, storage, env separation.
**Needs testing:** every RLS policy and trigger with real test users per role.

## Open questions
1. Media storage: Cloudflare R2 or Supabase Storage?
2. Rich-text editor: TipTap (recommended)?
3. Category-scoped `edit_own` / publish: confirm Editor global vs per-category by default.

## Update: defaults applied
Decisions: Supabase Storage, TipTap editor, Editor permissions global by default.
**Added (untested):** migration 0003 (media, videos, homepage sections, breaking news, navigation, pages + versions, submissions inbox, storage buckets, RLS); Next.js skeleton with server Supabase client, `requirePermission()`, login, newsroom dashboard (live counts), and a DB-driven placeholder homepage.
**Still to do:** middleware session refresh, tsconfig/tailwind config, article editor (TipTap), workflow actions, media upload with MIME sniffing, Owner Console, public article/category/search pages, audit-log writes, tests.

## Update: editorial workflow (untested)
**Added:** migration 0004 (status changes only via `transition_article()`, with per-step permissions, required comments, review history, audit log writes, `publish_due_articles()` for scheduled posts); article list, create and edit pages with a TipTap editor; workflow buttons; session middleware; tsconfig, next.config, root layout.
**Placeholder:** `src/app/layout.tsx` uses inline styles until Tailwind and shadcn/ui are set up.
**Still to do:** cron route for scheduled publishing, image upload, autosave and unsaved-changes warning, public article page, user/role management UI, Owner Console, tests.

## v0.2: Public reading experience (untested)
Added: cookie-less public Supabase client, `publishedArticles()` (published-only, never future-dated), DB-driven header/footer/breaking ticker, homepage rendered from `homepage_sections`, article page (safe JSON renderer, NewsArticle JSON-LD, canonical/OG), category pages with pagination, search (headline/summary), static pages, sitemap, robots, RSS, cron route for scheduled publishing, migration 0005 (default menus).
Known limits: search does not cover article body or tags yet; related articles use primary category only; per-minute cron requires Vercel Pro (Hobby allows daily); styling is minimal inline until v0.5.

## v0.3a: Media, taxonomy, inbox (untested)
Added: migration 0006 (storage policies, atomic `delete_category` with reassignment, inbox note/assign functions); newsroom layout with permission-aware nav; media upload with magic-byte checking (JPEG/PNG/WebP/GIF only, 10 MB, alt text required, SVG refused) and library; category manager (create, edit, SEO, hide, archive, safe delete); tag and article-type managers; public contact/news-tip form (honeypot, consent) and staff inbox with status, assignment and private notes; featured image fields on articles.
Known limits: no tip attachments yet; no tag merge; no rate limiting yet (v0.5); no image dimensions or resizing yet; featured image is a pasted URL, not a picker.
Next (v0.3b): user invitations, role and permission manager, homepage manager, autosave, tags on articles.

## v0.3b: Users, roles, homepage, tags, autosave (untested)
Added: migration 0007 (`create_role`, `set_role_permissions`, `duplicate_role`, `set_role_active`, `set_user_status`, `activate_my_profile`, `can_assign_role`; audit triggers on roles and user_roles; article_tags policies); invitation flow with password setup (`/auth/confirm`, `/auth/set-password`); Users, Roles and Homepage manager screens; article tags; autosave with leave-page warning.
**Security fix:** 0001's `block_escalation` let anyone with `roles.manage` assign any role, including Owner. 0007 replaces it so the assigner must hold every permission in the role.
**Setup needed for invitations:** in Supabase > Authentication > Email Templates, set the Invite and Reset Password links to
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password` (use `type=recovery` for reset). Set Site URL to your domain.
**Known limits:** homepage changes publish immediately (no preview); suspension blocks all permissions but does not end an existing login session; no per-user activity history screen yet; no profile editing screen.
**Needs testing:** Administrator cannot grant Owner; last Owner cannot be suspended; Sports Editor scoped to Sports cannot publish Politics; invite then set password then log in.

## v0.4: Owner Console (untested)
Added: migration 0008 (`save_settings()` with key whitelist, per-area permissions and value validation; direct writes to site_settings removed; brand upload policy; `create_page`/`save_page` with kept versions); Owner Console hub; settings screens for Brand identity (logo, favicon, share image, colours, fonts), General, Appearance, SEO, Social; Menu builder (multiple menus, one-level dropdowns, category/page/URL links); Pages and policies editor with version history; Activity log viewer.
Public site now reads these settings: logo, colours, fonts, corner radius, reading width, base text size, favicon, default share image, footer text and social links, indexing switch, Google verification.
**Needs testing:** change logo and colours then refresh the public site; Administrator cannot edit brand without `settings.edit_brand`; SVG with a script tag is refused; save a page twice and see two versions.
**Not built yet (still in the PRD):** email and notification settings (no email provider wired), integrations, security and backups screens, dark-logo and logo-icon variants, date/time format and currency settings, footer columns as a separate resource, team positions screen, homepage preview, theme live preview.

## v0.5: Hardening, videos, people, analytics (partly verified)
**Verified by running:** 12 automated tests (theme injection defences, image sniffing, unsafe-SVG refusal, YouTube parsing, reading time). `npm test`.
**Written, untested:** migration 0009; videos (newsroom manager, public list and player using youtube-nocookie, homepage section); author directory and author pages; team page and team positions manager; my-profile editor; rate limiting (contact form 5 per hour per connection, view counter 1 per article per hour); first-party view counts and a "Most Read" homepage section; cookie-consent banner that loads Google Analytics only after Accept; Integrations screen for the GA ID.
**Security fixes found in my own earlier SQL (in 0009):**
1. Anonymous visitors could read every active staff member's email through the public profile policy. Anonymous access is now limited to public columns. Signed-in staff can still see colleagues' emails.
2. A suspended user could set their own status back to active. Status now changes only through the admin functions; a trigger blocks everything else. The same trigger stops staff changing their own email, job title or department.
**Decision:** Tailwind and shadcn/ui are NOT done. Converting every screen blind, without being able to view it, would likely break layouts. The design system moves to v0.6, after the first deployment, when real screenshots are available.
**Still open:** video playlists and related articles; dashboard analytics charts and traffic sources (needs GA API or Search Console); email notifications; tip attachments; homepage and theme preview; tag merging; security, backups and notifications screens; dark logo variants. See TESTING.md and docs/BACKUPS.md.

## Deployment package
Added: `supabase/all_migrations.sql` (0001 to 0010 in one file), `supabase/bootstrap_owner.sql`, `.gitignore`, `DEPLOY.md`.
**Bugs fixed while assembling:** (1) `set_role_permissions` grouped its set operations wrongly, so removed permissions skipped the "you must hold it" check; (2) the Owner bootstrap line omitted the required profile row, so the first Owner could not have been created; (3) per-minute `vercel.json` cron would have been rejected on Vercel's free plan, so scheduled publishing now runs in Supabase via pg_cron (migration 0010).
