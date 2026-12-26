import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { TIER_KEYS } from "../scripts/record/claims.mjs";

const content = new URL("../content/dossiers/", import.meta.url);
const out = new URL("../out/", import.meta.url);
const page = async path => (await readFile(new URL(path + "index.html", out), "utf8")).replace(/<script\b.*?<\/script>/gs, "");
const home = await page("");

for (const file of await readdir(content)) {
  if (!file.endsWith(".json")) continue;
  const d = JSON.parse(await readFile(new URL(file, content), "utf8"));
  const base = `debates/${d.slug}/`;
  const dossier = await page(base);
  test(`${d.slug}: short, sourced briefing reachable from both entry points`, async () => {
    const path = base + "briefing/";
    for (const html of [home, dossier]) assert.ok(html.includes(path));
    const brief = await page(path);
    const facts = d.documented.filter(x => !x.flag).slice(0, 3);
    assert.equal(d.briefing.disagreements.length, 2);
    for (const topic of d.briefing.disagreements) assert.ok(brief.includes(topic));
    assert.equal((brief.match(/<article>/g) ?? []).length, facts.length);
    for (const fact of facts) {
      assert.ok(brief.includes(fact.brief ?? fact.text));
      assert.ok(brief.includes(`evidence/${fact.id}/`));
      for (const source of fact.sources) assert.ok(brief.includes(`${base}#source-${source}`));
    }
    const open = d.uncertainties.filter(x => !x.flag);
    const question = open.find(q => q.id === d.briefing.question) ?? open[0];
    if (question) assert.ok(brief.includes(question.title));
    // Automatically revised claims use their complete text until a new short version exists.
    if (facts.every(f => f.brief)) {
      const words = [d.question, ...facts.map(f => f.brief), ...d.briefing.disagreements, question?.title].join(" ").split(/\s+/);
      assert.ok(words.length <= 170);
    }
  });

  test(`${d.slug}: all evidence links serve dated, attributed cards and real PNGs`, async () => {
    for (const [tier, key] of Object.entries(TIER_KEYS)) {
      for (const item of d[key]) {
        const path = `${base}evidence/${item.id}/`;
        assert.ok(dossier.includes(path));
        const card = await page(path);
        assert.ok(card.includes(`class="sheet-tier">${tier}<`));
        assert.ok(card.includes(`#q-${item.id}`));
        assert.ok(card.includes("Record updated"));
        for (const id of item.sources) {
          const source = d.sources.find(s => s.id === id);
          assert.ok(card.includes(source.url.replaceAll("&", "&amp;")));
        }
        assert.equal(card.includes("Save PNG"), !item.flag);
        if (item.flag) assert.ok(card.includes("May be out of date"));
        assert.ok(card.match(/property="og:image" content="([^"]+)"/)?.[1].endsWith(path + "card.png"));
        const png = await readFile(new URL(path + "card.png", out));
        assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
        assert.equal(png.readUInt32BE(16), 1200);
        assert.equal(png.readUInt32BE(20), 630);
      }
    }
  });
}
