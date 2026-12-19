"use client";
import { useEffect, useRef, useState } from "react";

type Props = { save: (fd: FormData) => Promise<{ ok: boolean }> };

/** Saves headline, summary and body 15 s after the last edit, and warns before leaving with unsaved changes. */
export default function AutoSave({ save }: Props) {
  const [state, setState] = useState<"idle" | "dirty" | "saving" | "saved" | "failed">("idle");
  const marker = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);

  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) e.preventDefault(); };
    const onInput = () => {
      dirty.current = true; setState("dirty");
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        setState("saving");
        try { const r = await save(new FormData(form)); dirty.current = !r.ok; setState(r.ok ? "saved" : "failed"); }
        catch { setState("failed"); }
      }, 15000);
    };
    const onSubmit = () => { clearTimeout(timer.current); dirty.current = false; };
    form.addEventListener("input", onInput);
    form.addEventListener("submit", onSubmit);
    window.addEventListener("beforeunload", warn);
    return () => { clearTimeout(timer.current); form.removeEventListener("input", onInput); form.removeEventListener("submit", onSubmit); window.removeEventListener("beforeunload", warn); };
  }, [save]);

  const text = { idle: "", dirty: "Unsaved changes", saving: "Saving…", saved: "Draft autosaved", failed: "Autosave failed. Use Save draft." }[state];
  return <span ref={marker} role="status" aria-live="polite"><small>{text}</small></span>;
}
