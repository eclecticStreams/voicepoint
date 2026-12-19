-- VoicePoint Media | Migration 0010 | Publish scheduled articles every minute inside Supabase.
-- Requires the pg_cron extension: enable it first under Database > Extensions.
-- (Vercel's free plan only allows daily cron jobs, so the schedule lives here instead.)
create extension if not exists pg_cron;
select cron.schedule('publish-due-articles', '* * * * *', $$select public.publish_due_articles()$$);
