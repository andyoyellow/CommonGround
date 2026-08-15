import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-${path}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("renders the Common Ground homepage", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Common Ground/);
  assert.match(html, /Start with what/);
  assert.match(html, /Immigration enforcement and due process/);
  assert.match(html, /Youth social-media restrictions/);
  assert.match(html, /AI data centers and energy demand/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Starter Project/i);
});

test("renders dossier-specific content and metadata", async () => {
  const routes = [
    ["immigration-enforcement-due-process", /Immigration enforcement and due process — Common Ground/],
    ["youth-social-media-restrictions", /Youth and social-media restrictions — Common Ground/],
    ["ai-data-centers-energy-demand", /AI data centers and the energy system — Common Ground/],
  ];
  for (const [slug, expectedTitle] of routes) {
    const response = await render(`/debates/${slug}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Each side/);
    assert.match(html, /Why the disagreement persists/);
    assert.match(html, expectedTitle);
    assert.doesNotMatch(html, /og\.png/);
  }
});

test("renders the methodology and removes starter assets", async () => {
  const response = await render("/methodology");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Neutrality is a/);
  assert.match(html, /Three evidence tiers/);
  assert.match(html, /Source selection/);
  const packageJson = await readFile(new URL("../package.json", import.meta.url), "utf8");
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url)));
});
