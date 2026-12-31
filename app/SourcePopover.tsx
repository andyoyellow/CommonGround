"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { Source } from "./data";

/**
 * A citation number that opens a small card with the source's details and a
 * direct link, so readers can check evidence without leaving their place.
 * Without JavaScript it stays a plain link to the source list.
 */
export default function SourcePopover({ source, number, dossierPath = "" }: { source: Source; number: number; dossierPath?: string }) {
  const [display, setDisplay] = useState<"closed" | "hover" | "pinned">("closed");
  const open = display !== "closed";
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const [shift, setShift] = useState(0);
  const id = useId();

  // The card is centred on its number; nudge it back inside the viewport near the edges.
  useLayoutEffect(() => {
    if (!open || !card.current) { setShift(0); return; }
    const margin = 12;
    const rect = card.current.getBoundingClientRect();
    const left = rect.left - shift;
    const right = rect.right - shift;
    const next = left < margin ? margin - left : right > window.innerWidth - margin ? window.innerWidth - margin - right : 0;
    if (next !== shift) setShift(next);
  }, [open, shift]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setDisplay("closed"); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setDisplay("closed"); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  // Mouse users get the card on hover; touch and keyboard users tap or press Enter.
  const hover = (next: boolean) => (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      if (!next && card.current?.contains(document.activeElement)) return;
      setDisplay(value => value === "pinned" ? value : next ? "hover" : "closed");
    }, next ? 150 : 250);
  };

  return (
    <span className="source-ref" ref={root} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDisplay("closed");
    }} onPointerEnter={hover(true)} onPointerLeave={hover(false)}>
      <a
        onKeyDown={event => {
          if (event.key === " ") { event.preventDefault(); event.currentTarget.click(); }
        }}
        ref={trigger}
        href={`${dossierPath}#source-${source.id}`}
        role="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`Source ${number}: ${source.title}`}
        onClick={(event) => { event.preventDefault(); window.clearTimeout(hoverTimer.current); setDisplay(value => value === "pinned" ? "closed" : "pinned"); }}
      >
        {number}
      </a>
      {open && (
        <span className="source-card" ref={card} id={id} role="dialog" aria-label={`Source ${number}`} style={shift ? { transform: `translateX(calc(-50% + ${shift}px))` } : undefined}>
          <span className="source-card-type">{source.type}</span>
          <span className="source-card-title">{source.title}</span>
          <span className="source-card-meta">{source.publisher} · {source.published}</span>
          <span className="source-card-links">
            <a href={source.url} target="_blank" rel="noopener noreferrer">Open source <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a>
            <a href={`${dossierPath}#source-${source.id}`} onClick={() => setDisplay("closed")}>In source list</a>
          </span>
        </span>
      )}
    </span>
  );
}
