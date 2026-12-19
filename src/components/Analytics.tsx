"use client";
import { useEffect, useState } from "react";

/** Loads Google Analytics only after the visitor accepts. Choice is remembered in this browser. */
export default function Analytics({ gaId }: { gaId: string }) {
  const [choice, setChoice] = useState<string | null | undefined>(undefined);
  useEffect(() => { try { setChoice(localStorage.getItem("vp-consent")); } catch { setChoice("declined"); } }, []);
  useEffect(() => {
    if (choice !== "granted" || !/^G-[A-Z0-9]{6,12}$/.test(gaId)) return;
    const w = window as any;
    w.dataLayer = w.dataLayer || [];
    // GA requires the arguments object, not an array
    function gtag(..._a: unknown[]) { w.dataLayer.push(arguments); }
    gtag("js", new Date()); gtag("config", gaId, { anonymize_ip: true });
    const s = document.createElement("script");
    s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
    document.head.appendChild(s);
  }, [choice, gaId]);
  const decide = (v: string) => { try { localStorage.setItem("vp-consent", v); } catch {} setChoice(v); };
  if (choice !== null) return null;
  return (
    <div role="dialog" aria-label="Cookie consent" style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#222", color: "#fff", padding: 12, zIndex: 50 }}>
      We use analytics cookies to understand how the site is used. <button onClick={() => decide("granted")}>Accept</button> <button onClick={() => decide("declined")}>Decline</button>
    </div>
  );
}
