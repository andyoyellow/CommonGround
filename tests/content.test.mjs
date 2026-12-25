import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

// Validates content/dossiers/*.json: every citation resolves, every open
// question id resolves, and the interactive sections have what they need.
const dir = new URL("../content/dossiers/", import.meta.url);
const files = (await readdir(dir)).filter((name) => name.endsWith(".json"));
const dossiers = await Promise.all(files.map(async (name) => ({ name, data: JSON.parse(await readFile(new URL(name, dir), "utf8")) })));
const config = JSON.parse(await readFile(new URL("../app/news/config.json", import.meta.url), "utf8"));

const record = async (name) => JSON.parse(await readFile(new URL(`../content/record/${name}.json`, import.meta.url), "utf8"));

const SOURCE_TYPES = new Set(["Primary source", "Government analysis", "Expert consensus", "Independent research", "News reporting"]);
const TIERS = new Set(["Documented", "Broadly supported", "Still unresolved"]);
const questionIds = (d) => new Set([...d.uncertainties.map((u) => u.id), ...d.resolutionConditions.map((_, i) => `watch-${i + 1}`)]);

test("each dossier file is named after its slug, and numbers are unique", () => {
  assert.ok(dossiers.length > 0);
  for (const { name, data } of dossiers) assert.equal(name, `${data.slug}.json`);
  const numbers = dossiers.map(({ data }) => data.number);
  assert.equal(new Set(numbers).size, numbers.length);
});

test("every cited source id exists, and every source is cited", () => {
  for (const { data } of dossiers) {
    const ids = new Set(data.sources.map((s) => s.id));
    assert.equal(ids.size, data.sources.length, `${data.slug}: duplicate source ids`);
    const cited = [...data.documented, ...data.consensus, ...data.uncertainties, ...data.perspectives].flatMap((item) => item.sources);
    for (const id of cited) assert.ok(ids.has(id), `${data.slug}: cites unknown source "${id}"`);
    for (const id of ids) assert.ok(cited.includes(id), `${data.slug}: source "${id}" is never cited`);
    for (const source of data.sources) {
      assert.ok(SOURCE_TYPES.has(source.type), `${data.slug}/${source.id}: unknown type "${source.type}"`);
      assert.match(source.url, /^https:\/\//, `${data.slug}/${source.id}: url must be https`);
    }
  }
});

test("open questions have unique ids that drivers and news rules resolve", () => {
  for (const { data } of dossiers) {
    const ids = questionIds(data);
    assert.equal(data.uncertainties.length, new Set(data.uncertainties.map((u) => u.id)).size, `${data.slug}: duplicate uncertainty ids`);
    for (const u of data.uncertainties) assert.match(u.id ?? "", /^[a-z0-9-]+$/, `${data.slug}: uncertainty "${u.title}" needs an id`);
    for (const driver of data.drivers) for (const id of driver.questions) assert.ok(ids.has(id), `${data.slug}/${driver.name}: unknown question "${id}"`);
    for (const question of config.topics[data.slug]?.questions ?? []) assert.ok(ids.has(question.id), `config ${data.slug}: unknown question "${question.id}"`);
  }
});

test("every position states a worry, and every driver has one stance per position", () => {
  for (const { data } of dossiers) {
    for (const p of data.perspectives) assert.ok(p.worry?.trim(), `${data.slug}/${p.name}: missing worry`);
    for (const driver of data.drivers) {
      assert.equal(driver.stances.length, data.perspectives.length, `${data.slug}/${driver.name}: needs one stance per position`);
      assert.ok(driver.questions.length > 0, `${data.slug}/${driver.name}: link at least one open question`);
    }
  }
});

test("revision logs are dated, newest first, and name real tiers", () => {
  for (const { data } of dossiers) {
    assert.ok(data.revisions.length > 0, `${data.slug}: needs a revision log`);
    const dates = data.revisions.map((r) => r.date);
    for (const date of dates) assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(dates, [...dates].sort().reverse(), `${data.slug}: revisions must be newest first`);
    for (const r of data.revisions) for (const tier of r.tiers) assert.ok(TIERS.has(tier), `${data.slug}: unknown tier "${tier}"`);
    assert.ok(!Number.isNaN(Date.parse(data.lastReviewed)), `${data.slug}: lastReviewed must be a date`);
  }
});

test("every dossier has news matching rules", () => {
  for (const { data } of dossiers) assert.ok(config.topics[data.slug], `${data.slug}: add a topic to app/news/config.json`);
});

test("every claim has a unique permanent id", () => {
  for (const { data } of dossiers) {
    const claims = [...data.documented, ...data.consensus, ...data.uncertainties];
    for (const claim of claims) assert.match(claim.id ?? "", /^[a-z0-9-]+$/, `${data.slug}: "${claim.title}" needs an id`);
    const ids = claims.map((claim) => claim.id);
    assert.equal(new Set(ids).size, ids.length, `${data.slug}: duplicate claim ids`);
    assert.ok(!ids.includes("common-ground"), `${data.slug}: "common-ground" is reserved for the summary`);
  }
});

test("the approved source list is valid", async () => {
  const sources = await record("sources");
  assert.ok(sources.length >= 1 && sources.length <= 64, "the web tools accept at most 64 domains");
  assert.equal(new Set(sources.map((s) => s.domain)).size, sources.length);
  for (const { domain, kind, owner } of sources) {
    assert.match(domain, /^[a-z0-9-]+(\.[a-z0-9-]+)+$/, `${domain}: plain domain only`);
    assert.ok(["primary", "research", "newsroom"].includes(kind), `${domain}: unknown kind`);
    assert.ok(owner?.trim(), `${domain}: needs an owner`);
  }
});

test("every current source is on the approved list", async () => {
  const domains = (await record("sources")).map((s) => s.domain);
  for (const { data } of dossiers) {
    for (const { url } of data.sources) {
      const host = new URL(url).hostname;
      assert.ok(domains.some((d) => host === d || host.endsWith(`.${d}`)), `${data.slug}: ${host} is not approved`);
    }
  }
});

test("the updater starts in a safe state", async () => {
  assert.equal((await record("config")).mode, "trial");
});
