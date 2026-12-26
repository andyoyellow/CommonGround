"use client";

import { Arrow, ClockIcon, Cover } from "./Art";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Dossier } from "./data";
import { useLiveNews } from "./LiveNews";
import { topicNews, type NewsSnapshot } from "./news";

const ALL = "All topics";
const WEEK = 7 * 864e5;
// Topic tabs only help once there are enough dossiers to need filtering.
const MIN_FOR_TABS = 6;

/** Reports filed in the week before the snapshot was taken (stable between server and browser). */
function recentCount(snapshot: NewsSnapshot, slug: string) {
  const cutoff = Date.parse(snapshot.generatedAt) - WEEK;
  return topicNews(snapshot, slug).reporting.filter((item) => Date.parse(item.published) >= cutoff).length;
}

export default function HomeClient({ dossiers }: { dossiers: Dossier[] }) {
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState("");
  // The same live snapshot the "In the news" list below uses, so the badges agree with it.
  const { snapshot } = useLiveNews();
  const categories = useMemo(() => [ALL, ...new Set(dossiers.map((dossier) => dossier.category))], [dossiers]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return dossiers.filter((dossier) => {
      const categoryMatch = category === ALL || dossier.category === category;
      const queryMatch = !normalized || [dossier.shortTitle, dossier.title, dossier.question, dossier.category, dossier.commonGround, ...dossier.drivers.map((driver) => driver.name)]
        .join(" ").toLowerCase().includes(normalized);
      return categoryMatch && queryMatch;
    });
  }, [category, dossiers, query]);

  const clear = () => { setQuery(""); setCategory(ALL); };

  return (
    <>
      <div className="explore-tools">
        <h2 id="debates-heading">Current debates</h2>
        <label className="search-field">
          <span className="sr-only">Search the dossiers</span>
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
      <p className="sr-only" aria-live="polite">{filtered.length === dossiers.length ? "" : `${filtered.length} of ${dossiers.length} dossiers shown`}</p>

      {filtered.length > 0 && (
        <div className="debate-grid">
          {filtered.map((dossier) => {
            const fresh = recentCount(snapshot, dossier.slug);
            return (
              <article className="debate-card" key={dossier.slug}>
                <Cover slug={dossier.slug} />
                <div className="card-topline"><span>{dossier.category}</span><span>{dossier.readTime}</span></div>
                <h3>{dossier.shortTitle}</h3>
                <div className="common-record">
                  <span className="sr-only">The common record</span>
                  <p>{dossier.commonGround}</p>
                </div>
                <ul className="driver-list" aria-label="Why people disagree">
                  {dossier.drivers.slice(0, 3).map((driver) => <li key={driver.name}>{driver.name}</li>)}
                </ul>
                {fresh > 0 && <Link className="card-fresh" href={`/debates/${dossier.slug}#latest`}><span className="live-dot" aria-hidden="true" />{fresh} new {fresh === 1 ? "report" : "reports"} this week</Link>}
                <div className="entry-links">
                  <Link className="brief-link" href={`/debates/${dossier.slug}/briefing/`}><ClockIcon />60-second briefing<span className="sr-only">: {dossier.shortTitle}</span></Link>
                  <Link className="card-link" href={`/debates/${dossier.slug}`}>Full dossier<span className="sr-only">: {dossier.title}</span> <Arrow /></Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {filtered.length === 0 && (
        <div className="empty-state">
          <strong>No dossiers match {query ? <>“{query}”</> : "that filter"}.</strong>
          <button type="button" onClick={clear}>Clear filters</button>
        </div>
      )}
    </>
  );
}
