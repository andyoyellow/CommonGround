"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Perspective } from "./data";

const letter = (index: number) => String.fromCharCode(65 + index);

/** Section 02: every position as a card, or any two side by side on shared rows. */
export default function PerspectiveExplorer({ perspectives, refs }: { perspectives: Perspective[]; refs: ReactNode[] }) {
  const [mode, setMode] = useState<"cards" | "compare">("cards");
  const [pair, setPair] = useState<[number, number]>([0, 1]);

  // Links in the disagreement section should also work while comparing a pair.
  useEffect(() => {
    if (mode !== "compare") return;
    const showPosition = () => {
      if (!location.hash.startsWith("#position-")) return;
      setMode("cards");
      requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
    };
    window.addEventListener("hashchange", showPosition);
    return () => window.removeEventListener("hashchange", showPosition);
  }, [mode]);

  const choose = (side: 0 | 1, value: number) => setPair((current) => {
    const next: [number, number] = [...current];
    // Picking the position already on the other side swaps the two.
    if (next[1 - side] === value) next[1 - side] = next[side];
    next[side] = value;
    return next;
  });

  const rows: { label: string; render: (p: Perspective, index: number) => ReactNode }[] = [
    { label: "Core thesis", render: (p) => <p className="thesis">{p.thesis}</p> },
    { label: "Prioritizes", render: (p) => <div className="values">{p.values.map((value) => <b key={value}>{value}</b>)}</div> },
    { label: "Most worried about", render: (p) => <p>{p.worry}</p> },
    { label: "Strongest arguments", render: (p) => <ul>{p.case.map((point) => <li key={point}>{point}</li>)}</ul> },
    { label: "Grounded in", render: (_p, index) => <div className="perspective-sources">{refs[index]}</div> },
  ];

  return (
    <>
      <div className="view-toggle" role="group" aria-label="How to show the positions">
        <button type="button" aria-pressed={mode === "cards"} onClick={() => setMode("cards")}>All positions</button>
        <button type="button" aria-pressed={mode === "compare"} onClick={() => setMode("compare")}>Compare two</button>
      </div>

      {mode === "cards" ? (
        <div className="perspective-grid">
          {perspectives.map((perspective, index) => (
            <article className="perspective-card" key={perspective.name} id={`position-${letter(index).toLowerCase()}`}>
              <div className="perspective-index">Position {letter(index)}</div>
              <h3>{perspective.name}</h3>
              <p className="thesis">{perspective.thesis}</p>
              <ul>{perspective.case.map((point) => <li key={point}>{point}</li>)}</ul>
              <p className="worry"><span>Most worried about</span>{perspective.worry}</p>
              <div className="values"><span>Prioritizes</span>{perspective.values.map((value) => <b key={value}>{value}</b>)}</div>
              <div className="perspective-sources">Grounded in source{perspective.sources.length === 1 ? "" : "s"} {refs[index]}</div>
            </article>
          ))}
        </div>
      ) : (
        <div className="compare-table" role="table" aria-label={`Position ${letter(pair[0])} compared with position ${letter(pair[1])}`}>
          <div className="compare-row compare-head" role="row">
            <span role="columnheader"><span className="sr-only">Aspect</span></span>
            {([0, 1] as const).map((side) => (
              <span role="columnheader" key={side}>
                <label>
                  <span className="sr-only">{side === 0 ? "First" : "Second"} position</span>
                  <select value={pair[side]} onChange={(event) => choose(side, Number(event.target.value))}>
                    {perspectives.map((p, index) => <option key={p.name} value={index}>Position {letter(index)}: {p.name}</option>)}
                  </select>
                </label>
              </span>
            ))}
          </div>
          {rows.map((row) => (
            <div className="compare-row" role="row" key={row.label}>
              <span className="compare-label" role="rowheader">{row.label}</span>
              {pair.map((index) => <div role="cell" key={index} data-position={`Position ${letter(index)}`}>{row.render(perspectives[index], index)}</div>)}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
