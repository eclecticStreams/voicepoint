import { cache } from "react";
import { supabasePublic } from "./supabase/public";

export const getPublicSettings = cache(async (): Promise<Record<string, any>> => {
  const { data } = await supabasePublic().from("site_settings").select("key,value");
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
});
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
