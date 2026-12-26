"use client";

import { useState, useSyncExternalStore } from "react";
import { ShareIcon } from "./Art";

const subscribe = () => () => {};

export default function CardActions({ title, text, image, file }: {
  title: string; text: string; image: string; file: string;
}) {
  const native = useSyncExternalStore(subscribe, () => typeof navigator.share === "function", () => false);
  const [notice, setNotice] = useState("");
  const [fallback, setFallback] = useState("");

  async function send(action: "share" | "link" | "text") {
    const url = window.location.origin + window.location.pathname;
    const value = action === "text" ? text + "\n\n" + url : url;
    setFallback("");
    setNotice("");
    if (action === "share") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if ((error as DOMException).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(value);
      setNotice(action === "text" ? "Evidence, sources and link copied." : "Card link copied.");
    } catch {
      setFallback(value);
      setNotice("Select and copy the text below.");
    }
  }

  return (
    <div className="card-actions">
      <div>
        {native && <button type="button" onClick={() => send("share")}><ShareIcon />Share</button>}
        <button type="button" onClick={() => send("link")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2.5 2.5M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2.5-2.5"/></svg>
          Copy link
        </button>
        <button type="button" onClick={() => send("text")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="14" rx="2"/><path d="M5 16H3V2h13v3"/></svg>
          Copy text
        </button>
        <a href={image} download={file}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5"/></svg>
          Save PNG
        </a>
      </div>
      <p role="status">{notice}</p>
      {fallback && <textarea readOnly aria-label="Copy manually" rows={4} onFocus={event => event.target.select()} value={fallback} />}
    </div>
  );
}
