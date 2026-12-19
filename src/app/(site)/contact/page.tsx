import { submitContact } from "@/lib/actions/submissions";

export const metadata = { title: "Contact and news tips" };

export default async function Contact({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  if (sp.sent) return (<><h1>Thank you</h1><p>We have received your message.</p></>);
  return (
    <>
      <h1>Contact us / send a news tip</h1>
      <p><small>This form is not guaranteed to be anonymous. If your safety is at risk, do not include identifying details. Contact fields are optional for tips.</small></p>
      {sp.error && <p role="alert">{sp.error === "consent" ? "Please accept the privacy acknowledgement." : sp.error === "rate" ? "Too many messages from your connection. Please try again later." : "Please check the form and try again."}</p>}
      <form action={submitContact} style={{ display: "grid", gap: 10, maxWidth: 560 }}>
        <select name="kind" defaultValue="news_tip" aria-label="Type">
          <option value="news_tip">News tip</option><option value="general">General enquiry</option><option value="press_release">Press release</option>
          <option value="advertising">Advertising</option><option value="partnership">Partnership</option><option value="correction">Correction request</option><option value="complaint">Complaint</option>
        </select>
        <input name="name" placeholder="Name (optional)" maxLength={100} />
        <input name="email" type="email" placeholder="Email (optional)" maxLength={150} />
        <input name="phone" placeholder="Phone (optional)" maxLength={30} />
        <input name="subject" placeholder="Subject" required minLength={3} maxLength={200} />
        <textarea name="message" placeholder="Details" required minLength={10} maxLength={5000} rows={6} />
        <input name="location" placeholder="Location" maxLength={150} />
        <textarea name="links" placeholder="Supporting links (one per line)" rows={2} />
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
        <label><input type="checkbox" name="consent" /> I have read the privacy policy and understand how my information will be used.</label>
        <button type="submit">Send</button>
      </form>
    </>
  );
}
