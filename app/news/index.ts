import { isItem, validSnapshot } from "./validate";
import config from "./config.json";
import snapshot from "./latest.json";

export type NewsItem = {
  title: string;
  url: string;
  outlet: string;
  kind: string;
  published: string;
  /** Open-question ids in the dossier this item speaks to (see "questions" in config.json). */
  bearsOn?: string[];
};

export type TopicNews = { reporting: NewsItem[]; official: NewsItem[] };

export type NewsSnapshot = {
  generatedAt: string;
  outlets: string[];
  topics: Record<string, TopicNews>;
};

const empty: TopicNews = { reporting: [], official: [] };

/** The snapshot fetched at build time by scripts/fetch-news.mjs. */
export const buildSnapshot = snapshot as NewsSnapshot;

export const topicNews = (data: NewsSnapshot, slug: string): TopicNews => data.topics[slug] ?? empty;

/** Every outlet we monitor, de-duplicated, for the methodology page. */
export const monitoredOutlets = Object.entries(
  config.feeds.reduce<Record<string, string>>((all, feed) => ({ ...all, [feed.outlet]: feed.kind }), { "Federal Register": "Official record" }),
).map(([outlet, kind]) => ({ outlet, kind }));

// Where the browser looks for fresh headlines. NEXT_PUBLIC_NEWS_URL points at a
// copy refreshed on a schedule without rebuilding the site (see
// .github/workflows/refresh-news.yml); otherwise the copy shipped with the build.
export const newsJsonUrl = process.env.NEXT_PUBLIC_NEWS_URL || `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/news.json`;

/** Fetches the newest snapshot the host is serving (picks up scheduled rebuilds). */
export async function fetchSnapshot(signal?: AbortSignal): Promise<NewsSnapshot | null> {
  try {
    const response = await fetch(newsJsonUrl, { cache: "no-store", signal });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return validSnapshot(data, Object.keys(config.topics)) ? data : null;
  } catch {
    return null;
  }
}

type FederalRegisterDoc = { title: string; html_url: string; publication_date: string; type: string };

/**
 * Queries the Federal Register API directly from the browser (it allows
 * cross-origin requests). The saved actions remain available on failure.
 */
export async function fetchOfficialActions(slug: string, signal?: AbortSignal): Promise<NewsItem[] | null> {
  const topic = (config.topics as Record<string, { federalRegister: { params: string[][]; title: string; exclude?: string } }>)[slug];
  if (!topic) return null;
  const since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const query = new URLSearchParams([
    ["per_page", "1000"], ["order", "newest"], ["conditions[publication_date][gte]", since],
    ["fields[]", "title"], ["fields[]", "html_url"], ["fields[]", "publication_date"], ["fields[]", "type"],
    ...(topic.federalRegister.params as [string, string][]),
  ]);
  try {
    const response = await fetch(`https://www.federalregister.gov/api/v1/documents.json?${query}`, { signal });
    if (!response.ok) return null;
    const data = (await response.json()) as { results?: FederalRegisterDoc[] };
    const title = new RegExp(topic.federalRegister.title, "i");
    const exclude = topic.federalRegister.exclude ? new RegExp(topic.federalRegister.exclude, "i") : null;
    if (!Array.isArray(data.results)) return null;
    return data.results
      .filter((doc) => title.test(doc.title) && !exclude?.test(doc.title))
      .map((doc) => ({
        title: doc.title,
        url: doc.html_url,
        outlet: `Federal Register · ${doc.type}`,
        kind: "Official record",
        published: new Date(`${doc.publication_date}T12:00:00Z`).toISOString(),
      })).filter(isItem);
  } catch {
    return null;
  }
}

/** Merges two lists newest-first, dropping duplicate links. */
export function mergeNews(a: NewsItem[], b: NewsItem[], limit: number) {
  const seen = new Set<string>();
  return [...a, ...b]
    .sort((x, y) => Date.parse(y.published) - Date.parse(x.published))
    .filter((item) => !seen.has(item.url) && seen.add(item.url))
    .slice(0, limit);
}

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Stable on server and client: "Nov 4". */
export const shortDate = (iso: string) => dateFormat.format(new Date(iso));

/** "just now", "12 min ago", "3 hr ago", "2 days ago", then the date. */
export function relativeTime(iso: string, now: number) {
  const minutes = Math.round((now - Date.parse(iso)) / 60000);
  if (minutes < -1) return shortDate(iso);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return shortDate(iso);
}
