# VoicePoint Media: Deployment Guide

Three services, three jobs. **Supabase** = database, login, image storage. **GitHub** = the code. **Vercel** = the live website.

## Step 1: Supabase (about 10 minutes)
1. supabase.com > New project. Choose a region close to Nigeria (e.g. Europe/London), set a strong database password and save it.
2. **Database > Extensions**: turn ON `pg_cron`.
3. **SQL Editor > New query**: paste the entire contents of `supabase/all_migrations.sql` and click Run. It should finish with "Success". If it stops with an error, copy the exact error message and send it to me. Do not re-run the whole script after a partial failure without telling me, because some parts will already exist.
4. **Authentication > Users > Add user > Create new user**: your email and a strong password (12+ characters). Tick "Auto Confirm User".
5. **SQL Editor**: open `supabase/bootstrap_owner.sql`, change the email and name to yours, Run. You are now the Owner.
6. **Authentication > Sign In / Providers > Email**: turn OFF "Allow new users to sign up" (staff join by invitation only).
7. **Authentication > URL Configuration**: set Site URL to your website address once you have it (Step 3), and add `https://YOUR-DOMAIN/**` under Redirect URLs.
8. **Authentication > Email Templates**:
   - Invite user: link must be `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/set-password`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/set-password`
9. **Project Settings > API**: copy three values for Step 3: Project URL, anon (public) key, service_role key.
10. Before inviting staff: **Authentication > SMTP Settings**, add a real email provider. The built-in sender allows only a few emails per hour.
11. Before launch: upgrade to the Pro plan (daily backups). The free plan has none, and it pauses inactive projects.

## Step 2: GitHub
1. New repository, **Private**, empty.
2. Upload the project files (everything in this folder except `node_modules`, `.env.local`). On a phone, use github.dev or a Codespace; the web upload does not unpack zip files.
3. Check `.gitignore` is included. Never upload `.env.local` or any key.

## Step 3: Vercel
1. vercel.com > Add New > Project > import the GitHub repo. Framework: Next.js (auto-detected). Root directory: the folder containing `package.json`.
2. Add these Environment Variables (Production and Preview):

| Name | Value | Secret? |
|------|-------|---------|
| NEXT_PUBLIC_SUPABASE_URL | Supabase Project URL | no |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Supabase anon (public) key | no |
| SUPABASE_SERVICE_ROLE_KEY | Supabase service_role key | **YES. Never share, never commit** |
| NEXT_PUBLIC_SITE_URL | `https://your-site.vercel.app` at first, your real domain later (no trailing slash) | no |
| RATE_LIMIT_SALT | any long random string (40+ characters) | yes |
| CRON_SECRET | any long random string (optional backup; scheduling runs in Supabase) | yes |

3. Deploy. If the build fails, send me the full error text from the build log.
4. After the first deploy, put the live address into `NEXT_PUBLIC_SITE_URL` and Supabase's Site URL, then redeploy.
5. Custom domain: Project > Settings > Domains, then update the two values again.

## Step 4: First checks
1. Open `/login`, sign in with the Owner account. You should land on the newsroom.
2. Owner console > Brand identity: upload a logo; refresh the public site after a minute.
3. Create a test article, submit, approve, publish; confirm it shows on the homepage.
4. Work through `TESTING.md` with one test user per role, then do the backup drill in `docs/BACKUPS.md`.

## Known risks to be aware of
All code and SQL has been written without being run against a live project, apart from 12 automated tests. Expect a few errors on first deployment. Fix them on a staging project before the public sees anything.

## Keeping the project awake
Supabase's free plan pauses a project after about a week with no activity. Two protections:
1. `vercel.json` runs `/api/cron/publish` once a day. That route calls the database, so it counts as activity. It needs `CRON_SECRET` set in Vercel (Vercel sends it automatically). Daily is the most the free Vercel plan allows; scheduled articles are published by pg_cron inside Supabase, not by this job.
2. Upgrade Supabase to Pro before launch. Paid projects are not paused, and you get daily backups.
Check that the job runs: Vercel > your project > Settings > Cron Jobs, and look at its logs after the first day.
