import { createClient } from "@supabase/supabase-js";

/** Cookie-less anon client for public pages: cacheable, and never sees staff-only rows. */
export const supabasePublic = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
