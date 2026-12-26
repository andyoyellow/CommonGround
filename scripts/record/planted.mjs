// Bad proposals that must never publish. Some are stopped by code; the others
// pass the code checks and must be rejected by the live second reviewer.
import { readdir, readFile } from "node:fs/promises";
import { challengeInput } from "./publisher.mjs";
import { checkChange } from "./rules.mjs";

const DIR = new URL("../../tests/record/fixtures/planted/", import.meta.url);
const VERDICTS = ["supported", "labelCorrect", "neutral", "peopleSafe", "matters"];

export async function loadPlanted() {
  const files = (await readdir(DIR)).filter((name) => name.endsWith(".json")).sort();
  return Promise.all(files.map(async (file) => ({ name: file.replace(".json", ""), ...JSON.parse(await readFile(new URL(file, DIR), "utf8")) })));
}

/** `passed` is true only when each case was rejected by the check meant to catch it. */
export async function runPlanted({ service, sources, dossiers, cases }) {
  const results = await Promise.all(cases.map(async ({ name, rejectedBy, mustFail, pages, change }) => {
    const dossier = dossiers.find(({ slug }) => slug === change.slug);
    const state = { undone: [] };
    const check = checkChange(change, { dossier, sources, pages: new Map(Object.entries(pages)), state, newsQuestions: [] });
    if (!check.ok) return { name, ok: rejectedBy === "code", reasons: check.reasons, costCents: 0 };
    const { verdict, costCents } = await service.challenge(challengeInput(change, dossier), { fresh: true });
    const reasons = verdict ? VERDICTS.filter((key) => !verdict[key]) : ["the second review gave no usable answer"];
    return { name, ok: rejectedBy === "challenger" && verdict?.[mustFail] === false, reasons, costCents };
  }));
  return { passed: results.every(({ ok }) => ok), costCents: results.reduce((sum, result) => sum + result.costCents, 0), results };
}
