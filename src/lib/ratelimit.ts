import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { supabaseAdmin } from "./supabase/admin";

/** Returns false when this visitor has used up `max` hits in the window. Fails open if the limiter is unavailable. */
export async function allow(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
    const key = createHash("sha256").update(`${process.env.RATE_LIMIT_SALT ?? "vp"}:${ip}`).digest("hex");
    const { data, error } = await supabaseAdmin().rpc("rate_limit_hit", { p_bucket: bucket, p_key: key, p_max: max, p_window_seconds: windowSeconds });
    return error ? true : data === true;
  } catch { return true; }
}
