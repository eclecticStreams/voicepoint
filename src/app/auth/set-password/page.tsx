import { setPassword } from "@/lib/actions/admin";

export default async function SetPassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main style={{ maxWidth: 360, margin: "10vh auto", padding: 16 }}>
      <h1>Set your password</h1>
      {error && <p role="alert">{error === "1" ? "Use at least 12 characters, and make both entries match." : "Could not set the password. Your link may have expired."}</p>}
      <form action={setPassword} style={{ display: "grid", gap: 12 }}>
        <input name="password" type="password" placeholder="New password (12+ characters)" required minLength={12} autoComplete="new-password" />
        <input name="confirm" type="password" placeholder="Confirm password" required minLength={12} autoComplete="new-password" />
        <button type="submit">Save and continue</button>
      </form>
    </main>
  );
}
