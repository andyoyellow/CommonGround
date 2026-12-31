// Pulls recent headlines from the vetted feeds in app/news/config.json,
// matches them to each dossier, and writes:
//   app/news/latest.json  – read by the pages at build time
//   public/news.json      – polled by the browser for newer snapshots
//
// Runs before `dev` and `build`. It never fails the build: if the network is
// down it keeps the previous snapshot, or writes an empty one.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const root = new URL("../", import.meta.url);
const config = JSON.parse(await readFile(new URL("app/news/config.json", root), "utf8"));
const outFiles = [new URL("app/news/latest.json", root), new URL("public/news.json", root)];

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const userAgent = "CommonGroundNewsBot/1.0 (+https://github.com/andyoyellow/CommonGround)";

// ---------- feed parsing ----------

const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…" };

function decode(text = "") {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (match, name) => named[name.toLowerCase()] ?? match)
    // Some feeds escape their HTML (&lt;p&gt;), so strip tags again once decoded.
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block, name) {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return match ? match[1] : "";
}

function link(block) {
  // Atom: <link href="…"> with no rel, or rel="alternate".
  const atom = block.match(/<link\b(?![^>]*\brel=["'](?!alternate)[^"']*["'])[^>]*\bhref=["']([^"']+)["']/i);
  if (atom) return decode(atom[1]);
  return decode(tag(block, "link")) || decode(tag(block, "guid"));
}

export function parseFeed(xml) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return blocks.map((block) => {
    const date = tag(block, "pubDate") || tag(block, "published") || tag(block, "updated") || tag(block, "dc:date");
    return {
      title: decode(tag(block, "title")),
      url: link(block),
      summary: decode(tag(block, "description") || tag(block, "summary")).slice(0, 400),
      published: new Date(decode(date)).getTime(),
    };
  }).filter((item) => item.title && /^https?:\/\//.test(item.url) && Number.isFinite(item.published));
}

// ---------- matching ----------

export function compile(rules) {
  const ci = (list = []) => list.map((source) => new RegExp(source, "i"));
  return {
    any: ci(rules.any),
    caseSensitive: (rules.caseSensitive ?? []).map((source) => new RegExp(source)),
    all: (rules.all ?? []).map(ci),
  };
}

function hits(rules, text) {
  const direct = [...rules.any, ...rules.caseSensitive].filter((re) => re.test(text)).length;
  const combined = rules.all.length > 0 && rules.all.every((group) => group.some((re) => re.test(text))) ? 1 : 0;
  return direct + combined;
}

// Drop sponsored/advertorial posts and opinion/editorial pieces so the
// reporting column stays focused on straight news and analysis.
const excludedUrl = /\/(spons|sponsored|partner-content|paid-post|brand-studio|opinion|opinions|editorial|editorials|op-ed|commentary|letters)\b/i;
const excludedTitle = /^(sponsored|opinion|editorial|op-ed|commentary|letter to the editor)\s*[:|—–-]/i;

export function isExcluded(item) {
  return excludedUrl.test(item.url) || excludedTitle.test(item.title);
}

// A headline match is enough. A match only in the summary needs two separate
// signals, so passing mentions don't pull in unrelated stories.
export function matches(rules, item) {
  if (isExcluded(item)) return false;
  return hits(rules, item.title) > 0 || hits(rules, item.summary) >= 2;
}

/**
 * Everything a topic needs to file a headline: the match rules above, plus
 * optional gates (`require`: one of these must appear in the title or
 * summary; `excludeTitle`: off-topic patterns) and the open questions a
 * headline can be tagged with.
 */
export function compileTopic(topic) {
  return {
    match: compile(topic.match),
    // A company profile or a construction story may mention the topic in
    // passing. Check for the policy question independently of geography.
    focus: topic.focus?.map(pattern => new RegExp(pattern, "i")),
    require: topic.require ? compile({ any: topic.require.any }) : null,
    excludeTitle: topic.excludeTitle ? new RegExp(topic.excludeTitle, "i") : null,
    questions: (topic.questions ?? []).map((question) => ({ id: question.id, rules: compile(question) })),
  };
}

export function relevant(topic, item) {
  if (!matches(topic.match, item)) return false;
  if (topic.excludeTitle?.test(item.title)) return false;
  const text = `${item.title} ${item.summary ?? ""}`;
  if (topic.focus && !topic.focus.some(pattern => pattern.test(text))) return false;
  return !topic.require || hits(topic.require, text) > 0;
}

/** Ids of the dossier's open questions this headline speaks to. */
export function tagQuestions(topic, item) {
  const text = `${item.title} ${item.summary ?? ""}`;
  return topic.questions.filter((question) => hits(question.rules, text) > 0).map((question) => question.id);
}

const normalize = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function pick(items, limit, perOutlet = 2) {
  const seen = new Set();
  const outletCount = new Map();
  const result = [];
  for (const item of items.sort((a, b) => b.published - a.published)) {
    const key = normalize(item.title);
    const count = outletCount.get(item.outlet) ?? 0;
    if (seen.has(key) || seen.has(item.url) || count >= perOutlet) continue;
    seen.add(key);
    seen.add(item.url);
    outletCount.set(item.outlet, count + 1);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result.map(({ title, url, outlet, kind, published, bearsOn }) => ({ title, url, outlet, kind, published: new Date(published).toISOString(), ...(bearsOn?.length ? { bearsOn } : {}) }));
}

// ---------- fetching ----------

async function get(url) {
  const response = await fetch(url, { headers: { "user-agent": userAgent, accept: "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml, */*" }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

export function federalRegisterUrl(params, sinceDays = 365) {
  const since = new Date(now - sinceDays * DAY).toISOString().slice(0, 10);
  const query = new URLSearchParams([
    ["per_page", "1000"], ["order", "newest"], ["conditions[publication_date][gte]", since],
    ["fields[]", "title"], ["fields[]", "html_url"], ["fields[]", "publication_date"], ["fields[]", "type"],
    ...params,
  ]);
  return `https://www.federalregister.gov/api/v1/documents.json?${query}`;
}

async function main() {
  const topics = Object.entries(config.topics).map(([slug, topic]) => ({ slug, topic, rules: compileTopic(topic) }));
  const oldestCutoff = now - Math.max(config.maxAgeDays, ...topics.map(({ topic }) => topic.maxAgeDays ?? 0)) * DAY;

  const feedResults = await Promise.all(config.feeds.map(async (feed) => {
    try {
      const items = parseFeed(await get(feed.url)).filter((item) => item.published >= oldestCutoff && item.published <= now + DAY);
      return { feed, items, ok: true };
    } catch (error) {
      return { feed, items: [], ok: false, error: String(error.message ?? error) };
    }
  }));

  const federalResults = await Promise.all(topics.map(async ({ slug, topic }) => {
    try {
      const data = JSON.parse(await get(federalRegisterUrl(topic.federalRegister.params)));
      const title = new RegExp(topic.federalRegister.title, "i");
      const exclude = topic.federalRegister.exclude ? new RegExp(topic.federalRegister.exclude, "i") : null;
      const rules = compileTopic(topic);
      const items = (data.results ?? []).filter((doc) => title.test(doc.title) && !exclude?.test(doc.title)).map((doc) => ({
        title: doc.title, url: doc.html_url, outlet: `Federal Register · ${doc.type}`, kind: "Official record",
        published: new Date(`${doc.publication_date}T12:00:00Z`).getTime(),
        bearsOn: tagQuestions(rules, { title: doc.title }),
      }));
      return { slug, items, ok: true };
    } catch (error) {
      return { slug, items: [], ok: false, error: String(error.message ?? error) };
    }
  }));

  const okFeeds = feedResults.filter((result) => result.ok);
  const okFederal = federalResults.filter((result) => result.ok);
  if (okFeeds.length === 0 && okFederal.length === 0) {
    console.warn("[news] No sources reachable; keeping the previous snapshot if there is one.");
    try {
      const previous = await readFile(outFiles[0], "utf8");
      for (const file of outFiles.slice(1)) await writeFile(file, previous);
      return;
    } catch {
      // No previous snapshot: fall through and write an empty one.
    }
  }

  const output = { generatedAt: new Date(now).toISOString(), outlets: [...new Set([...okFeeds.map((result) => result.feed.outlet), ...(okFederal.length ? ["Federal Register"] : [])])].sort(), topics: {} };
  for (const { slug, topic, rules } of topics) {
    const cutoff = now - (topic.maxAgeDays ?? config.maxAgeDays) * DAY;
    const candidates = feedResults.flatMap(({ feed, items }) => (!feed.topics || feed.topics.includes(slug))
      ? items.filter((item) => item.published >= cutoff && relevant(rules, item)).map((item) => ({ ...item, outlet: feed.outlet, kind: feed.kind, bearsOn: tagQuestions(rules, item) }))
      : []);
    const federal = federalResults.find((result) => result.slug === slug)?.items ?? [];
    output.topics[slug] = {
      reporting: pick(candidates.filter((item) => item.kind !== "Official record"), config.perTopic),
      official: pick([...federal, ...candidates.filter((item) => item.kind === "Official record")], 5, 5),
    };
  }

  await mkdir(new URL("public/", root), { recursive: true });
  const json = `${JSON.stringify(output, null, 2)}\n`;
  for (const file of outFiles) await writeFile(file, json);

  const failed = [...feedResults.filter((result) => !result.ok).map((result) => `${result.feed.outlet} (${result.error})`), ...federalResults.filter((result) => !result.ok).map((result) => `Federal Register/${result.slug} (${result.error})`)];
  const counts = Object.entries(output.topics).map(([slug, topic]) => `${slug}: ${topic.reporting.length}+${topic.official.length}`).join(", ");
  console.log(`[news] ${okFeeds.length}/${feedResults.length} feeds ok · ${counts}`);
  if (failed.length) console.warn(`[news] Unreachable: ${failed.join("; ")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
