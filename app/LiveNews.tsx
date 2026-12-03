"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildSnapshot, fetchOfficialActions, fetchSnapshot, mergeNews, relativeTime, shortDate, topicNews,
  type NewsItem, type NewsSnapshot,
} from "./news";

const REFRESH_MS = 10 * 60 * 1000;

// Several components on a page share one request per refresh.
let pending: { at: number; promise: Promise<NewsSnapshot | null> } | null = null;
function sharedSnapshot() {
  if (!pending || Date.now() - pending.at > 30_000) pending = { at: Date.now(), promise: fetchSnapshot() };
  return pending.promise;
}

/** Ticks once a minute so relative times stay current; null until mounted (avoids hydration mismatch). */
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/**
 * Starts from the build-time snapshot, then refreshes while the tab is open:
 * every 10 minutes, and whenever the reader returns to a stale tab.
 */
export function useLiveNews(onRefresh?: () => Promise<void>) {
  const [snapshot, setSnapshot] = useState<NewsSnapshot>(buildSnapshot);
  const [checking, setChecking] = useState(false);
  const lastCheck = useRef(0);
  const extra = useRef(onRefresh);
  useEffect(() => { extra.current = onRefresh; }, [onRefresh]);

  const refresh = useCallback(async () => {
    lastCheck.current = Date.now();
    setChecking(true);
    const [next] = await Promise.all([sharedSnapshot(), extra.current?.()]);
    if (next && Date.parse(next.generatedAt) >= Date.parse(buildSnapshot.generatedAt)) setSnapshot(next);
    setChecking(false);
  }, []);

  useEffect(() => {
    // Defer the first check so it never competes with hydration.
    const first = window.setTimeout(refresh, 0);
    const id = window.setInterval(() => { if (document.visibilityState === "visible") refresh(); }, REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible" && Date.now() - lastCheck.current > REFRESH_MS / 2) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearTimeout(first); window.clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  return { snapshot, checking, refresh };
}

function When({ iso, now, dateOnly = false }: { iso: string; now: number | null; dateOnly?: boolean }) {
  return <time dateTime={iso}>{now === null || dateOnly ? shortDate(iso) : relativeTime(iso, now)}</time>;
}

type QuestionRef = { id: string; label: string; anchor: string };

function NewsList({ items, now, dateOnly, empty, questions = [] }: { items: NewsItem[]; now: number | null; dateOnly?: boolean; empty: string; questions?: QuestionRef[] }) {
  if (items.length === 0) return <p className="news-empty">{empty}</p>;
  return (
    <ol className="news-list">
      {items.map((item) => (
        <li key={item.url}>
          <div className="news-meta">
            <span className="news-outlet">{item.outlet}</span>
            {item.kind && item.kind !== "Official record" && <span className="news-kind">{item.kind}</span>}
            <When iso={item.published} now={now} dateOnly={dateOnly} />
          </div>
          <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}<span className="sr-only"> (opens in a new tab)</span></a>
          <BearsOn ids={item.bearsOn} questions={questions} />
        </li>
      ))}
    </ol>
  );
}

/** Links a headline to the open questions in the record that it speaks to. */
function BearsOn({ ids, questions }: { ids?: string[]; questions: QuestionRef[] }) {
  const matched = questions.filter((question) => ids?.includes(question.id));
  if (matched.length === 0) return null;
  return (
    <div className="bears-on">
      <span>Bears on</span>
      {matched.map((question) => <a key={question.id} href={question.anchor}>{question.label}</a>)}
    </div>
  );
}

function UpdatedLine({ snapshot, now, checking, refresh, extra }: { snapshot: NewsSnapshot; now: number | null; checking: boolean; refresh: () => void; extra?: string }) {
  return (
    <div className="news-status" role="status">
      <span className={`live-dot ${checking ? "checking" : ""}`} aria-hidden="true" />
      <span>
        {checking ? "Checking for updates…" : <>Headlines updated <When iso={snapshot.generatedAt} now={now} /></>}
        {" · "}{snapshot.outlets.length} newsrooms and agencies monitored{extra}
      </span>
      <button type="button" onClick={refresh} disabled={checking}>Refresh</button>
    </div>
  );
}

/** Updates since the last review, newest first, and how many bear on open questions. */
function sinceReview(news: { reporting: NewsItem[]; official: NewsItem[] }, lastReviewed: string) {
  const reviewed = Date.parse(lastReviewed);
  const items = [...news.reporting, ...news.official].filter((item) => Date.parse(item.published) > reviewed);
  return { count: items.length, tagged: items.filter((item) => item.bearsOn?.length).length };
}

/** A compact line under the common record; the full list sits below the reviewed record. */
export function NewsStrip({ slug, lastReviewed }: { slug: string; lastReviewed: string }) {
  const { snapshot } = useLiveNews();
  const { count, tagged } = sinceReview(topicNews(snapshot, slug), lastReviewed);
  if (count === 0) return null;
  const short = lastReviewed.replace(/,? \d{4}$/, "");
  return (
    <div className="news-strip shell">
      <span className="live-dot" aria-hidden="true" />
      <p>
        <strong>Since {short}: {count} {count === 1 ? "update" : "updates"}</strong> from monitored newsrooms and official records{tagged > 0 && <>, {tagged} bearing on open questions</>}. Not yet part of the reviewed record.
      </p>
      <a href="#latest">See latest developments <span aria-hidden="true">↓</span></a>
    </div>
  );
}

export function DossierNews({ slug, lastReviewed, questions = [] }: { slug: string; lastReviewed: string; questions?: QuestionRef[] }) {
  const now = useNow();
  const [official, setOfficial] = useState<NewsItem[] | null>(null);
  const loadOfficial = useCallback(async () => {
    const live = await fetchOfficialActions(slug);
    if (live) setOfficial(live);
  }, [slug]);
  const { snapshot, checking, refresh } = useLiveNews(loadOfficial);

  const news = topicNews(snapshot, slug);
  const officialItems = official ? mergeNews(official, news.official.filter((item) => !item.outlet.startsWith("Federal Register")), 5) : news.official;
  const { count: fresh } = sinceReview({ reporting: news.reporting, official: officialItems }, lastReviewed);

  return (
    <section className="news-section" id="latest" aria-labelledby="latest-heading">
      <div className="shell">
        <div className="section-intro">
          <span className="section-number">Now</span>
          <div><span className="kicker">Since the last review</span><h2 id="latest-heading">Latest developments</h2></div>
          <p>Headlines matched to this question from newsrooms across the spectrum, policy research, trade press, and official records. They are not yet part of the reviewed record above; where one speaks to an open question, we say which.{fresh > 0 && <> <strong>{fresh} new since {lastReviewed}.</strong></>}</p>
        </div>
        <div className="news-columns">
          <div>
            <h3 className="news-heading">Reporting</h3>
            <NewsList items={news.reporting} now={now} questions={questions} empty="No matching reports from our monitored newsrooms in the past few weeks." />
          </div>
          <div>
            <h3 className="news-heading">Official actions</h3>
            <NewsList items={officialItems} now={now} dateOnly questions={questions} empty="No new federal rules, orders, or reports on this question in the past year." />
          </div>
        </div>
        <UpdatedLine snapshot={snapshot} now={now} checking={checking} refresh={refresh} extra={official ? " · Federal Register checked live" : ""} />
      </div>
    </section>
  );
}

export function HomeNews({ dossiers }: { dossiers: { slug: string; shortTitle: string }[] }) {
  const now = useNow();
  const { snapshot, checking, refresh } = useLiveNews();

  // Newest two reports per dossier, so one busy topic can't crowd out the rest.
  const items = dossiers
    .flatMap((dossier) => topicNews(snapshot, dossier.slug).reporting.slice(0, 2).map((item) => ({ ...item, dossier })))
    .sort((a, b) => Date.parse(b.published) - Date.parse(a.published));

  return (
    <section className="home-news shell" id="latest" aria-labelledby="home-news-heading">
      <div className="home-news-head">
        <div><span className="kicker">In the news</span><h2 id="home-news-heading">What’s new on these questions</h2></div>
        <p>Fresh reporting from newsrooms across the spectrum, filed under the question it bears on. Open a dossier to see the record behind the headline.</p>
      </div>
      {items.length === 0
        ? <p className="news-empty">No new reporting on these questions yet. Check back soon.</p>
        : (
          <ol className="home-news-list">
            {items.map((item) => (
              <li key={item.url}>
                <Link className="home-news-topic" href={`/debates/${item.dossier.slug}#latest`}>{item.dossier.shortTitle}</Link>
                <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}<span className="sr-only"> (opens in a new tab)</span></a>
                <div className="news-meta">
                  <span className="news-outlet">{item.outlet}</span>
                  {item.kind && item.kind !== "Official record" && <span className="news-kind">{item.kind}</span>}
                  <When iso={item.published} now={now} />
                </div>
              </li>
            ))}
          </ol>
        )}
      <UpdatedLine snapshot={snapshot} now={now} checking={checking} refresh={refresh} />
    </section>
  );
}
