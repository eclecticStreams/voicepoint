# Backup and Recovery (NOT yet tested: complete the drill before launch)

## What to protect
1. **Database** (all content, users, settings): Supabase Postgres.
2. **Files** (images, brand assets): Supabase Storage bucket `media`. Bucket `tips` holds confidential attachments.
3. **Code and migrations**: GitHub (private repo).
4. **Secrets**: keep a copy of environment variables in a password manager. Never in GitHub.

## Backups
- Supabase Pro plan includes daily database backups with a retention window. The free plan does not: do not launch on it.
- Add your own weekly off-site copy:
  `pg_dump "$DATABASE_URL" --format=custom --file=voicepoint-$(date +%F).dump`
  Store it encrypted in a separate account (not the same provider login).
- Storage: copy the `media` bucket weekly with the Supabase CLI or an S3-compatible sync.

## Restore drill (do this on a throwaway Supabase project, never on production)
1. Create a new empty project.
2. Run migrations 0001 to 0009 in order, or restore from the dump: `pg_restore --clean --no-owner -d "$NEW_DATABASE_URL" voicepoint-YYYY-MM-DD.dump`
3. Copy storage files into the new project's buckets.
4. Point a staging deployment's environment variables at the new project.
5. Check: homepage shows content; an article opens; an image loads; log in as Owner; a role list appears.
6. Write the date, the dump used, time taken and any problems below.

| Date | Backup used | Time to restore | Result | Notes |
|------|-------------|-----------------|--------|-------|
| (not yet performed) | | | | |
