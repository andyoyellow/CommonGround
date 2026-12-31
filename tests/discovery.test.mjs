import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { examples, matchClaim, reading, topics } from "../app/check/match.ts";
import { validSnapshot } from "../app/news/validate.ts";

const dir = new URL("../content/dossiers/", import.meta.url);
const guides = await Promise.all((await readdir(dir)).filter(name => name.endsWith(".json")).map(async name => {
  const d = JSON.parse(await readFile(new URL(name, dir), "utf8"));
  return { ...d, positions: d.perspectives.map(p => p.name), date: d.revisions[0].date };
}));
const html = async path => (await readFile(new URL("../out/" + path + "index.html", import.meta.url), "utf8")).replace(/<script\b.*?<\/script>/gs, "");

test("the claim tool explains scope and privacy before input and offers an HTML alternative", async () => {
  const page = await html("check/");
  assert.match(page, /text stays on this device/);
  assert.match(page, /true-or-false verdict/);
  assert.match(page, /<noscript>.*#debates/);
  assert.ok(page.includes('maxlength="2000"') || page.includes('maxLength="2000"'));
});

for (const guide of guides) {
  const base = "debates/" + guide.slug + "/";
  test(guide.slug + " discussion guide uses the current record and all positions", async () => {
    const page = await html(base);
    const summary = page.match(/<section class="shared-banner".*?<\/section>/s)?.[0];
    for (const id of guide.commonGroundSources ?? []) assert.ok(summary.includes("#source-" + id));
    const guidePage = await html(base + "discuss/");
    for (const path of [base, base + "briefing/"]) assert.ok((await html(path)).includes(base + "discuss/"));
    assert.ok(guidePage.includes("Print or save PDF"));
    assert.ok(guidePage.includes("Share guide"));
    for (const name of guide.positions) assert.ok(guidePage.includes(name));
    for (const item of guide.documented.filter(x => x.flag)) assert.ok(!guidePage.includes("#q-" + item.id + '"'));
  });

  if (!topics[guide.slug]) continue;
  test(guide.slug + " example selects the correct topic", () => {
    const matches = matchClaim(examples[guide.slug], guides);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].guide.slug, guide.slug);
    assert.ok(matches[0].issues.length);
  });
  for (const issue of topics[guide.slug].issues) {
    test(issue.title + " maps to real positions and respects current evidence tiers", () => {
      const { facts, driver, question } = reading(guide, issue);
      assert.ok(issue.check.includes("?"));
      assert.equal(driver.stances.length, guide.positions.length);
      const expected = issue.facts.map(id => [...guide.documented, ...guide.consensus].find(item => item.id === id))
        .filter(item => item && !item.flag).slice(0, 2);
      assert.deepEqual(facts.map(x => x.item), expected);
      assert.equal(question, guide.uncertainties.find(q => q.id === issue.question && !q.flag));
    });
  }
}

test("matching excludes URLs and unrelated topics and lets readers resolve ambiguity", () => {
  for (const text of ["Ice cream is delicious", "AI hiring bill passes", "https://news.example/ice-agents-arrest", ""]) {
    assert.equal(matchClaim(text, guides).length, 0);
  }
  assert.equal(matchClaim("US agency bans TikTok", guides)[0].issues.length, 0);
  assert.equal(matchClaim("ICE arrests and AI power demand", guides).length, 2);
  assert.equal(matchClaim("Hearing rules for ICE", guides)[0].issues[0].title, "Removal without a full hearing");
});

test("flagged, reclassified or uncited findings never become affirmative results", () => {
  const guide = { documented: ["first", "second", "third"].map(id => ({ id, sources: ["ref"] })),
    sources: [{ id: "ref" }], consensus: [], uncertainties: [], drivers: [] };
  const [one, two, three] = guide.documented;
  one.flag = { since: "2026-01-01", reason: "Test" };
  two.sources = ["missing"];
  guide.uncertainties.push(three);
  guide.documented.pop();
  const issue = { facts: [one.id, two.id, three.id], question: one.id };
  assert.deepEqual(reading(guide, issue).facts, []);
  assert.equal(reading(guide, issue).question, undefined);
});

test("news refresh requires complete topics, valid dates and usable web links", () => {
  const generatedAt = "2026-12-01T00:00:00Z";
  const item = { title: "Example", url: "https://example.org/", published: generatedAt, kind: "Newsroom", outlet: "Example" };
  const data = { generatedAt, outlets: ["Example"], topics: { example: { reporting: [item], official: [] } } };
  assert.ok(validSnapshot(data, ["example"]));
  assert.ok(!validSnapshot(data, ["example", "missing"]));
  for (const invalid of [{ url: "file:///example" }, { title: {} }, { published: "yesterday" }, { bearsOn: 1 }]) {
    assert.ok(!validSnapshot({ ...data, topics: { example: { reporting: [{ ...item, ...invalid }], official: [] } } }, ["example"]));
  }
});
