import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

// `npm test` builds first; these check the static files written to out/.
const outRoot = new URL("../out/", import.meta.url);
const page = (path) => readFile(new URL(`${path}index.html`, outRoot), "utf8");

test("renders the Common Ground homepage", async () => {
  const html = await page("");
  assert.match(html, /Common Ground/);
  assert.match(html, /Start with what/);
  assert.match(html, /Shared facts\./);
  assert.match(html, /Different views\./);
  assert.match(html, /Immigration enforcement and due process/);
  assert.match(html, /Youth social-media restrictions/);
  assert.match(html, /AI data centers and energy demand/);
  assert.match(html, /og\.png/);
  assert.match(html, /What’s new on these questions/);
  assert.match(html, /href="#content"/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Starter Project/i);
});

test("renders dossier-specific content and metadata", async () => {
  const routes = [
    ["immigration-enforcement-due-process", /Immigration enforcement and due process — Common Ground/],
    ["youth-social-media-restrictions", /Youth and social-media restrictions — Common Ground/],
    ["ai-data-centers-energy-demand", /AI data centers and the energy system — Common Ground/],
  ];
  for (const [slug, expectedTitle] of routes) {
    const html = await page(`debates/${slug}/`);
    assert.match(html, /Each side/);
    assert.match(html, /Why the disagreement persists/);
    assert.match(html, expectedTitle);
    assert.match(html, /id="latest"/);
    assert.match(html, /Latest developments/);
    assert.match(html, /Official actions/);
    assert.match(html, /opengraph-image/);
  }
});

test("renders the methodology page", async () => {
  const html = await page("methodology/");
  assert.match(html, /Neutrality is a/);
  assert.match(html, /Three evidence tiers/);
  assert.match(html, /Source selection/);
  assert.match(html, /How we monitor the news/);
  assert.match(html, /Federal Register/);
});

test("cites the added primary sources", async () => {
  assert.match(await page("debates/immigration-enforcement-due-process/"), /Trump v\. J\.G\.G\./);
  assert.match(await page("debates/youth-social-media-restrictions/"), /Pew Research Center/);
  assert.match(await page("debates/ai-data-centers-energy-demand/"), /Lawrence Berkeley National Laboratory/);
});

test("publishes a news snapshot the browser can refresh from", async () => {
  const news = JSON.parse(await readFile(new URL("news.json", outRoot), "utf8"));
  assert.ok(!Number.isNaN(Date.parse(news.generatedAt)));
  for (const slug of ["immigration-enforcement-due-process", "youth-social-media-restrictions", "ai-data-centers-energy-demand"]) {
    assert.ok(Array.isArray(news.topics[slug]?.reporting), `${slug} has a reporting list`);
    assert.ok(Array.isArray(news.topics[slug]?.official), `${slug} has an official list`);
  }
});

test("ships a host-neutral static site", async () => {
  await access(new URL("og.png", outRoot));
  assert.match(await readFile(new URL("404.html", outRoot), "utf8"), /couldn’t find/);
  const packageJson = await readFile(new URL("../package.json", import.meta.url), "utf8");
  assert.doesNotMatch(packageJson, /vinext|wrangler|@openai\/|react-loading-skeleton/);
});

// These follow the saved state, because the updater runs them on its own changes.
test("shows check dates only once automatic checks have run", async () => {
  const { lastChecked } = JSON.parse(await readFile(new URL("../content/record/state.json", import.meta.url), "utf8"));
  assert.deepEqual(JSON.parse(await readFile(new URL("record-status.json", outRoot), "utf8")), { lastChecked });
  for (const slug of ["immigration-enforcement-due-process", "youth-social-media-restrictions", "ai-data-centers-energy-demand"]) {
    const html = await page(`debates/${slug}/`);
    const meta = /<div class="dossier-meta">.*?<a/s.exec(html)[0];
    if (lastChecked) assert.match(meta, /Checked/);
    else {
      assert.match(meta, /Reviewed/);
      assert.doesNotMatch(html, /Automatic checks|Automatic update</);
    }
  }
});

test("every logged change and flag in the content reaches its page", async () => {
  for (const slug of ["immigration-enforcement-due-process", "youth-social-media-restrictions", "ai-data-centers-energy-demand"]) {
    const dossier = JSON.parse(await readFile(new URL(`../content/dossiers/${slug}.json`, import.meta.url), "utf8"));
    const html = await page(`debates/${slug}/`);
    const visible = html.replace(/<script\b.*?<\/script>/gs, "");
    const flags = [dossier.commonGroundFlag, ...["documented", "consensus", "uncertainties"].flatMap((key) => dossier[key].map(({ flag }) => flag))].filter(Boolean);
    assert.equal(visible.split("May be out of date").length - 1, flags.length);
    assert.equal(visible.split(">Automatic update<").length - 1, dossier.revisions.filter(({ by }) => by === "automatic").length);
  }
});

test("keeps the feed ids of entries published before automatic updates", async () => {
  const feed = await readFile(new URL("updates.xml", outRoot), "utf8");
  const dossier = JSON.parse(await readFile(new URL("../content/dossiers/youth-social-media-restrictions.json", import.meta.url), "utf8"));
  const { date, summary } = dossier.revisions.at(-1);
  const escaped = summary.slice(0, 40).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  assert.ok(feed.includes(`<guid isPermaLink="false">${dossier.slug}:${date}:${escaped}</guid>`));
});

test("ships the front-page artwork and resolves the in-guide navigation", async () => {
  const home = await page("");
  for (const name of ["common-ground", "courthouse", "connection", "power"]) {
    const asset = `art/${name}.webp`;
    assert.ok(home.includes(asset));
    await access(new URL(asset, outRoot));
  }
  for (const slug of ["immigration-enforcement-due-process", "youth-social-media-restrictions", "ai-data-centers-energy-demand"]) {
    const html = await page(`debates/${slug}/`);
    const nav = html.match(/<nav class="reading-nav".*?<\/nav>/s)?.[0];
    assert.ok(nav, slug);
    for (const section of ["record", "perspectives", "divides", "latest", "revisions", "sources"]) {
      assert.ok(nav.includes(`href="#${section}"`));
      assert.ok(html.includes(`id="${section}"`));
    }
  }
});

test("only offers feedback through a configured destination", async () => {
  const email = process.env.NEXT_PUBLIC_CORRECTIONS_EMAIL?.trim();
  const endpoint = process.env.NEXT_PUBLIC_FEEDBACK_ENDPOINT?.trim();
  const enabled = Boolean(email || endpoint);
  for (const route of ["", "updates/", "debates/immigration-enforcement-due-process/", "methodology/"]) {
    const html = await page(route);
    assert.doesNotMatch(html, /editorial@commonground\.news/);
    assert.equal(html.includes('href="mailto:'), Boolean(email));
    if (email) assert.ok(html.includes(`href="mailto:${email}"`));
    if (route === "methodology/") assert.equal(html.includes("feedback form"), enabled);
    if (route === "updates/" || route.startsWith("debates/")) {
      assert.equal(html.includes('<form class="feedback-form"'), enabled);
      assert.equal(html.includes("Send to the editors"), Boolean(endpoint));
      assert.equal(html.includes("Write to the editors"), Boolean(email && !endpoint));
    }
  }
});
