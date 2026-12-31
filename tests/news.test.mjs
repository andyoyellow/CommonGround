import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { compile, compileTopic, matches, parseFeed, relevant } from "../scripts/fetch-news.mjs";

const config = JSON.parse(await readFile(new URL("../app/news/config.json", import.meta.url), "utf8"));
const rules = (slug) => compile(config.topics[slug].match);
const item = (title, summary = "", url = "https://example.org/story") => ({ title, summary, url });

test("parses RSS items with CDATA and entities", () => {
  const [entry] = parseFeed(`<rss><channel><item>
    <title><![CDATA[Court weighs &quot;expedited removal&quot; limits]]></title>
    <link>https://example.org/a?x=1&amp;y=2</link>
    <description>&lt;p&gt;Summary &amp; context&lt;/p&gt;</description>
    <pubDate>Wed, 04 Nov 2026 13:14:13 -0500</pubDate>
  </item></channel></rss>`);
  assert.equal(entry.title, 'Court weighs "expedited removal" limits');
  assert.equal(entry.url, "https://example.org/a?x=1&y=2");
  assert.equal(entry.summary, "Summary & context");
  assert.equal(new Date(entry.published).toISOString(), "2026-11-04T18:14:13.000Z");
});

test("parses Atom entries and prefers the alternate link", () => {
  const [entry] = parseFeed(`<feed><entry>
    <title type="html">Grid operators brace for data centers</title>
    <link rel="enclosure" href="https://example.org/image.jpg"/>
    <link rel="alternate" type="text/html" href="https://example.org/story"/>
    <updated>2026-11-04T13:30:25Z</updated>
  </entry></feed>`);
  assert.equal(entry.url, "https://example.org/story");
  assert.equal(entry.title, "Grid operators brace for data centers");
});

test("drops items without a usable link or date", () => {
  assert.equal(parseFeed("<rss><item><title>No link</title><pubDate>Wed, 04 Nov 2026 10:00:00 GMT</pubDate></item></rss>").length, 0);
  assert.equal(parseFeed("<rss><item><title>No date</title><link>https://example.org</link></item></rss>").length, 0);
});

test("matches headlines to the right dossier", () => {
  assert.ok(matches(rules("immigration-enforcement-due-process"), item("ICE detains U.S. citizens in raid")));
  assert.ok(!matches(rules("immigration-enforcement-due-process"), item("Ice storm closes schools across Midwest")));
  assert.ok(matches(rules("youth-social-media-restrictions"), item("States weigh social media limits for teens")));
  assert.ok(matches(rules("youth-social-media-restrictions"), item("Pennsylvania adopts school cellphone ban")));
  assert.ok(!matches(rules("youth-social-media-restrictions"), item("School principal documents wildfires")));
  assert.ok(matches(rules("ai-data-centers-energy-demand"), item("Voters across the country reject data centers")));
  assert.ok(matches(rules("ai-data-centers-energy-demand"), item("Utilities race to power AI as grid demand climbs")));
  assert.ok(!matches(rules("ai-data-centers-energy-demand"), item("New AI model writes poetry")));
});

test("a summary-only match needs two separate signals", () => {
  const immigration = rules("immigration-enforcement-due-process");
  assert.ok(!matches(immigration, item("Senator hospitalized", "He has criticized ICE in the past.")));
  assert.ok(matches(immigration, item("Senate vote tonight", "The bill funds ICE and changes asylum rules.")));
});

test("stories need an enforcement or energy angle as well as a topic and location", () => {
  const immigration = compileTopic(config.topics["immigration-enforcement-due-process"]);
  const energy = compileTopic(config.topics["ai-data-centers-energy-demand"]);
  assert.ok(!relevant(immigration, item("US immigrant entrepreneur builds a thriving business")));
  assert.ok(relevant(immigration, item("US immigration court hears appeals")));
  assert.ok(!relevant(energy, item("Traffic rises at Texas data center construction site")));
  assert.ok(relevant(energy, item("Texas data center proposed", "Can the local power grid handle it?")));
  assert.ok(relevant(energy, item("PJM capacity shortfall grows as data centers expand")));
});
