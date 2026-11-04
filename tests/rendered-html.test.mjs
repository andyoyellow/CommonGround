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
    assert.doesNotMatch(html, /og\.png/);
  }
});

test("renders the methodology page", async () => {
  const html = await page("methodology/");
  assert.match(html, /Neutrality is a/);
  assert.match(html, /Three evidence tiers/);
  assert.match(html, /Source selection/);
});

test("ships a host-neutral static site", async () => {
  await access(new URL("og.png", outRoot));
  await access(new URL("404.html", outRoot));
  const packageJson = await readFile(new URL("../package.json", import.meta.url), "utf8");
  assert.doesNotMatch(packageJson, /vinext|wrangler|@openai\/|react-loading-skeleton/);
});
