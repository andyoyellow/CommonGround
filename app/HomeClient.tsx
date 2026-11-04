"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Dossier } from "./data";

const categories = ["All topics", "Rights & government", "Youth & society", "Technology & economy"];

export default function HomeClient({ dossiers }: { dossiers: Dossier[] }) {
  const [category, setCategory] = useState("All topics");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return dossiers.filter((dossier) => {
      const categoryMatch = category === "All topics" || dossier.category === category;
      const queryMatch = !normalized || [dossier.title, dossier.category, dossier.commonGround, ...dossier.drivers.map((driver) => driver.name)]
        .join(" ").toLowerCase().includes(normalized);
      return categoryMatch && queryMatch;
    });
  }, [category, dossiers, query]);

  return (
    <>
      <div className="explore-tools" aria-label="Filter debates">
        <div className="category-tabs" role="group" aria-label="Debate categories">
          {categories.map((item) => (
            <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        <label className="search-field">
          <span className="sr-only">Search debates</span>
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search the questions" />
        </label>
      </div>

      <div className="debate-grid" aria-live="polite">
        {filtered.map((dossier) => (
          <article className={`debate-card ${dossier.accent}`} key={dossier.slug}>
            <div className="card-topline"><span>{dossier.category}</span><span>{dossier.number}</span></div>
            <h3>{dossier.shortTitle}</h3>
            <div className="common-record">
              <span className="record-label">The common record</span>
              <p>{dossier.commonGround}</p>
            </div>
            <div className="driver-list" aria-label="Key disagreement drivers">
              {dossier.drivers.slice(0, 3).map((driver) => <span key={driver.name}>{driver.name}</span>)}
            </div>
            <Link href={`/debates/${dossier.slug}`} aria-label={`Read the ${dossier.title} dossier`}>Read the dossier <span aria-hidden="true">↗</span></Link>
          </article>
        ))}
      </div>
      {filtered.length === 0 && <div className="empty-state"><strong>No debates match that search.</strong><button onClick={() => { setQuery(""); setCategory("All topics"); }}>Clear filters</button></div>}
    </>
  );
}
