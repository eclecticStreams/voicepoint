"use client";
import { useEffect } from "react";

export default function ViewPing({ id }: { id: string }) {
  useEffect(() => {
    try {
      const k = `vp-seen-${id}`;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch {}
    fetch("/api/view", { method: "POST", body: JSON.stringify({ id }), keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
