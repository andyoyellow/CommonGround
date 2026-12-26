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
