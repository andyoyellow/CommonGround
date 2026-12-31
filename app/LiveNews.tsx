"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  buildSnapshot, fetchOfficialActions, fetchSnapshot, mergeNews, relativeTime, shortDate, topicNews,
  type NewsItem, type NewsSnapshot,
} from "./news";
import { useNow } from "./useNow";

const REFRESH_MS = 10 * 60 * 1000;

// Several components on a page share one request per refresh.
let pending: Promise<NewsSnapshot | null> | undefined;
let current = buildSnapshot;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function sharedSnapshot() {
  pending ??= fetchSnapshot(AbortSignal.timeout(12000)).then(next => {
    if (!next || Date.parse(next.generatedAt) > Date.now() + 300000 || Date.parse(next.generatedAt) < Date.parse(current.generatedAt)) return null;
    current = next;
    listeners.forEach(listener => listener());
    return next;
  }).finally(() => { pending = undefined; });
  return pending;
}

function useSnapshot() {
  return useSyncExternalStore(subscribe, () => current, () => buildSnapshot);
}

// HomeNews and DossierNews own polling. Badges and the strip only subscribe.
export function RecentReporting({ slug }: { slug: string }) {
  const snapshot = useSnapshot();
  const now = useNow();
  if (now === null) return null;
  const count = topicNews(snapshot, slug).reporting.filter(item => {
    const age = now - Date.parse(item.published);
    return age >= 0 && age < 7 * 86400000;
  }).length;
  if (!count) return null;
  return <Link href={`/debates/${slug}/#latest`}><span className="live-dot" aria-hidden="true" />{count} {count === 1 ? "report" : "reports"} in the last 7 days</Link>;
}

/**
 * Starts from the build-time snapshot, then refreshes while the tab is open:
 * every 10 minutes, and whenever the reader returns to a stale tab.
 */
function useLiveNews(onRefresh?: () => Promise<void>) {
  const snapshot = useSnapshot();
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const lastCheck = useRef(0);
  const extra = useRef(onRefresh);
  useEffect(() => { extra.current = onRefresh; }, [onRefresh]);

  const refresh = useCallback(async () => {
    lastCheck.current = Date.now();
    setChecking(true);
    try {
      const [next] = await Promise.all([sharedSnapshot(), extra.current?.()]);
      setFailed(!next);
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    // Defer the first check so it never competes with hydration.
    const first = window.setTimeout(refresh, 0);
    const id = window.setInterval(() => { if (document.visibilityState === "visible") refresh(); }, REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === "visible" && Date.now() - lastCheck.current > REFRESH_MS / 2) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearTimeout(first); window.clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [refresh]);

  return { snapshot, checking, failed, refresh };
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

function UpdatedLine({ snapshot, now, checking, failed, refresh, extra }: { snapshot: NewsSnapshot; now: number | null; checking: boolean; failed: boolean; refresh: () => void; extra?: string }) {
  const stale = now !== null && now - Date.parse(snapshot.generatedAt) > 86400000;
  return (
    <div className="news-status" role="status">
      <span className={`live-dot ${checking || failed || stale ? "checking" : ""}`} aria-hidden="true" />
      <span>
        {checking ? "Checking for updates…" : <>
          {failed && "Couldn’t refresh headlines. "}
          {!snapshot.outlets.length ? "No feeds available." : <>
            {stale || failed ? "Showing saved headlines from " : "Headlines updated "}
            <When iso={snapshot.generatedAt} now={now} dateOnly={stale || failed} />
          </>}
        </>}
        {" · "}{snapshot.outlets.length} sources reached{extra}
      </span>
      <button type="button" onClick={refresh} disabled={checking}>Refresh</button>
    </div>
  );
}

/** Updates since the record was last checked or reviewed, and how many bear on open questions. */
function sinceReview(news: { reporting: NewsItem[]; official: NewsItem[] }, since: string) {
  const reviewed = Date.parse(since);
  const items = [...news.reporting, ...news.official].filter((item) => Date.parse(item.published) > reviewed);
  return { count: items.length, tagged: items.filter((item) => item.bearsOn?.length).length };
}

/** A compact line under the common record; the full list sits below the reviewed record. */
export function NewsStrip({ slug, since }: { slug: string; since: string }) {
  const snapshot = useSnapshot();
  // The separate Federal Register request can change the official list.
  // Count reporting here so this number stays true after that request.
  const { count, tagged } = sinceReview({ reporting: topicNews(snapshot, slug).reporting, official: [] }, since);
  if (count === 0) return null;
  return (
    <div className="news-strip shell">
      <span className="live-dot" aria-hidden="true" />
      <p>
        <strong>{count} {count === 1 ? "report" : "reports"} since {since}</strong>{tagged > 0 && <>, {tagged} linked to open questions</>}. These headlines sit outside the reviewed record.
      </p>
      <a href="#latest">See latest developments <span aria-hidden="true">↓</span></a>
    </div>
  );
}

export function DossierNews({ slug, since, checked, questions = [] }: { slug: string; since: string; checked: boolean; questions?: QuestionRef[] }) {
  const now = useNow();
  const [official, setOfficial] = useState<NewsItem[] | null>(null);
  const loadOfficial = useCallback(async () => {
    const live = await fetchOfficialActions(slug, AbortSignal.timeout(12000));
    setOfficial(live);
  }, [slug]);
  const { snapshot, checking, failed, refresh } = useLiveNews(loadOfficial);

  const news = topicNews(snapshot, slug);
  const officialItems = official ? mergeNews(news.official, official, 5) : news.official;
  const { count: fresh } = sinceReview({ reporting: news.reporting, official: officialItems }, since);

  return (
    <section className="news-section" id="latest" aria-labelledby="latest-heading">
      <div className="shell">
        <div className="section-intro">
          <span className="section-number">Now</span>
          <div><span className="kicker">Since the last {checked ? "check" : "review"}</span><h2 id="latest-heading">Latest developments</h2></div>
          <p>Headlines matched to this question from newsrooms across the spectrum, policy research, trade press, and official records. They are not yet part of the reviewed record above; where one speaks to an open question, we say which.{fresh > 0 && <> <strong>{fresh} new since {since}.</strong></>}</p>
        </div>
        <div className="news-columns">
          <div>
            <h3 className="news-heading">Reporting</h3>
            <NewsList items={news.reporting} now={now} questions={questions} empty="No matching reports in the available feeds." />
          </div>
          <div>
            <h3 className="news-heading">Official actions</h3>
            <NewsList items={officialItems} now={now} dateOnly questions={questions} empty="No matching official actions in the available feeds." />
          </div>
        </div>
        <UpdatedLine snapshot={snapshot} now={now} checking={checking} failed={failed} refresh={refresh} extra={official ? " · Federal Register checked live" : ""} />
      </div>
    </section>
  );
}

export function HomeNews({ dossiers }: { dossiers: { slug: string; shortTitle: string }[] }) {
  const now = useNow();
  const { snapshot, checking, failed, refresh } = useLiveNews();

  // Newest two reports per dossier, so one busy topic can't crowd out the rest.
  const items = dossiers
    .flatMap((dossier) => topicNews(snapshot, dossier.slug).reporting.slice(0, 2).map((item) => ({ ...item, dossier })))
    .sort((a, b) => Date.parse(b.published) - Date.parse(a.published));

  return (
    <section className="home-news shell" id="latest" aria-labelledby="home-news-heading">
      <div className="home-news-head">
        <div><span className="kicker">In the news</span><h2 id="home-news-heading">What’s new on these questions</h2></div>
        <p>Headlines are matched automatically. They haven’t been added to the reviewed record. <Link href="/check/">Find evidence behind a claim</Link>.</p>
      </div>
      {items.length === 0
        ? <p className="news-empty">No new reporting on these questions yet. Check back soon.</p>
        : (
          <ol className="home-news-list">
            {items.map((item) => (
              <li key={item.dossier.slug + item.url}>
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
      <UpdatedLine snapshot={snapshot} now={now} checking={checking} failed={failed} refresh={refresh} />
    </section>
  );
}
