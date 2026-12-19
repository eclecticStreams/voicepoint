import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { getPublicSettings } from "@/lib/settings";
import BrandMark from "@/components/BrandMark";

async function signIn(formData: FormData) {
  "use server";
  const db = await supabaseServer();
  const { error } = await db.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) redirect("/login?error=1");
  redirect("/newsroom");
}

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const settings = await getPublicSettings();
  return (
    <main style={{ maxWidth: 360, margin: "10vh auto", padding: 16 }}>
      <BrandMark s={settings} />
      <h1>Newsroom sign in</h1>
      {sp.error && <p role="alert">Email or password is incorrect.</p>}
      {sp.denied && <p role="alert">Your account doesn't have access to that page.</p>}
      <form action={signIn} style={{ display: "grid", gap: 12 }}>
        <input name="email" type="email" placeholder="Email" required autoComplete="email" />
        <input name="password" type="password" placeholder="Password" required autoComplete="current-password" />
        <button type="submit">Sign in</button>
      </form>
    </main>
  );
}
