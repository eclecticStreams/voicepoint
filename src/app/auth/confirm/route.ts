import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

// Invite and password-reset emails link here (configure the templates, see DEVLOG).
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const tokenHash = q.get("token_hash"), type = q.get("type") as EmailOtpType | null;
  let next = q.get("next") ?? "/newsroom";
  if (!next.startsWith("/") || next.startsWith("//")) next = "/newsroom"; // never redirect off-site
  if (tokenHash && type) {
    const db = await supabaseServer();
    const { error } = await db.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, req.url));
  }
  return NextResponse.redirect(new URL("/login?error=1", req.url));
}
