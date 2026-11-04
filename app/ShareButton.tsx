"use client";

import { useEffect, useRef, useState } from "react";

export default function ShareButton({ title }: { title: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function flash(next: "copied" | "failed") {
    setStatus(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), 2200);
  }

  async function share() {
    const url = window.location.href.split("#")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // The reader closed the share sheet: nothing to do.
        if ((error as DOMException).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      flash("copied");
    } catch {
      flash("failed");
    }
  }

  const label = status === "copied" ? "Link copied" : status === "failed" ? "Couldn’t copy link" : "Share dossier";
  return (
    <button type="button" className="share-button" onClick={share}>
      <span aria-live="polite">{label}</span> <span aria-hidden="true">↗</span>
    </button>
  );
}
