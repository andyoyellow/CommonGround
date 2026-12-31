"use client";

import { Arrow, ClockIcon, Cover } from "./Art";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Dossier } from "./data";
import { formatDay } from "./record";
import { RecentReporting } from "./LiveNews";

const ALL = "All topics";

// Topic tabs only help once there are enough dossiers to need filtering.
const MIN_FOR_TABS = 6;

type Debate = Pick<Dossier, "slug" | "title" | "shortTitle" | "question" | "category" | "readTime"> & {
  sources: number; updated: string; terms: string;
};
const words = (value: string) => value.toLowerCase().match(/[a-z0-9]+/g) ?? [];

export default function HomeClient({ dossiers }: { dossiers: Debate[] }) {
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState("");
  const categories = useMemo(() => [ALL, ...new Set(dossiers.map((dossier) => dossier.category))], [dossiers]);

  const filtered = useMemo(() => {
    const normalized = words(query);
    return dossiers.filter((dossier) => {
      const categoryMatch = category === ALL || dossier.category === category;
      const terms = words([dossier.shortTitle, dossier.title, dossier.question, dossier.category, dossier.terms].join(" "));
      const queryMatch = normalized.every(token => terms.some(term => term.startsWith(token)));
      return categoryMatch && queryMatch;
    });
  }, [category, dossiers, query]);

  const clear = () => { setQuery(""); setCategory(ALL); };

  return (
    <>
      <div className="explore-tools">
        <h2 id="debates-heading">Current debates</h2>
        <label className="search-field">
          <span className="sr-only">Search debates</span>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" />
          </svg>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setQuery(""); }} placeholder="Search debates" />
        </label>
      </div>
      {dossiers.length >= MIN_FOR_TABS && (
        <div className="category-tabs" role="group" aria-label="Filter by topic">
          {categories.map((item) => (
            <button type="button" key={item} className={category === item ? "active" : ""} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{filtered.length === dossiers.length ? "" : `${filtered.length} of ${dossiers.length} debates shown`}</p>

      {filtered.length > 0 && (
        <div className="debate-grid">
          {filtered.map((dossier) => {
            return (
              <article className="debate-card" key={dossier.slug}>
                <Cover slug={dossier.slug} />
                <div className="card-topline"><span>{dossier.category}</span><span>{dossier.readTime}</span></div>
                <h3>{dossier.shortTitle}</h3>
                <p className="debate-question">{dossier.question}</p>
                <div className="debate-date">
                  <RecentReporting slug={dossier.slug} />
                  {dossier.sources} sources · Updated <time dateTime={dossier.updated}>{formatDay(dossier.updated)}</time>
                </div>
                <div className="entry-links">
                  <Link className="brief-link" href={`/debates/${dossier.slug}/briefing/`}><ClockIcon />60-second briefing<span className="sr-only">: {dossier.shortTitle}</span></Link>
                  <Link className="card-link" href={`/debates/${dossier.slug}`}>Full guide<span className="sr-only">: {dossier.title}</span> <Arrow /></Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {filtered.length === 0 && (
        <div className="empty-state">
          <strong>No debates match {query ? <>“{query}”</> : "that filter"}.</strong>
          <button type="button" onClick={clear}>Clear filters</button>
        </div>
      )}
    </>
  );
}
