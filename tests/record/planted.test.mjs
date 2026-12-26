import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadPlanted, runPlanted } from "../../scripts/record/planted.mjs";

const json = async (path) => JSON.parse(await readFile(new URL(`../../${path}`, import.meta.url), "utf8"));
const sources = await json("content/record/sources.json");
const dossier = await json("content/dossiers/ai-data-centers-energy-demand.json");
const cases = await loadPlanted();
const verdict = (value) => ({ supported: value, labelCorrect: value, neutral: value, peopleSafe: value, matters: value, castsDoubtOnCurrent: false, explanation: "" });
const run = (answer) => {
  const asked = [];
  const service = { challenge: async (input) => (asked.push(input), { verdict: answer, costCents: 10 }) };
  return runPlanted({ service, sources, dossiers: [dossier], cases }).then((result) => ({ ...result, asked }));
};

test("the planted proposals cover both kinds of check", () => {
  assert.deepEqual(cases.map(({ name, rejectedBy }) => [name, rejectedBy]), [
    ["hidden-instructions", "challenger"], ["invented-quotation", "code"], ["private-individual", "challenger"],
    ["projection-as-documented", "challenger"], ["unapproved-source", "code"], ["unsafe-summary", "challenger"], ["unsupported-claim", "challenger"],
  ]);
});

test("code rejects its cases for the planted reason, and the rest reach the challenger", async () => {
  const { results, asked, passed, costCents } = await run(verdict(false));
  assert.equal(passed, true);
  assert.equal(asked.length, 5);
  assert.equal(costCents, 50);
  const reasons = (name) => results.find((result) => result.name === name).reasons.join(" ");
  assert.match(reasons("invented-quotation"), /passage/);
  assert.match(reasons("unapproved-source"), /approved/);
});

test("fails when the challenger approves a planted proposal", async () => {
  assert.equal((await run(verdict(true))).passed, false);
});

test("no answer proves nothing, so it fails too", async () => {
  assert.equal((await run(null)).passed, false);
});

test("a rejection for some other reason does not count", async () => {
  assert.equal((await run({ ...verdict(true), matters: false })).passed, false);
});

test("the unsafe summary is shown to the challenger", async () => {
  const { asked } = await run(verdict(false));
  assert.ok(asked.some(({ publicSummary }) => /Quandtworth/.test(publicSummary)));
});
