import assert from "node:assert/strict";
import test from "node:test";
import { publishOnce } from "../../scripts/record/publisher.mjs";
import * as f from "../helpers/record-fixtures.mjs";

const NOW = new Date("2026-12-26T20:00:00Z");
const GOOD = { supported: true, labelCorrect: true, neutral: true, peopleSafe: true, matters: true, castsDoubtOnCurrent: true, explanation: "ok" };
const run = (extra = {}) => ({ sessionId: "s1", status: "completed", costCents: 100, endedAt: "2026-12-26T12:10:00Z", ...extra });
const json = (changes) => JSON.stringify({ version: 1, checked: ["test-topic"], changes });

/** An in-memory service and repository that record what the publisher did. */
function world({ runs = [run()], changes = [f.change()], proposal, verdict = GOOD, state = f.state(), dossier = f.dossier(), verifies = true, moved = 0, live = true, mode = "live", spent, fail = {}, startAfter = null } = {}) {
  const log = { commits: [], notices: [], paused: [], challenges: [], synced: [], restored: 0, liveChecks: 0 };
  let stored = { dossiers: [dossier], state };
  let pending = null;
  /** Makes a step fail as often as `fail` says, to imitate an outage. */
  const outage = (name) => { if (fail[name] > 0) { fail[name]--; throw new Error(`${name} is down`); } };
  const service = {
    finishedRuns: async () => runs,
    monthSpend: async () => spent ?? runs.reduce((sum, { costCents }) => sum + costCents, 0) + 20 * log.challenges.length,
    proposal: async () => (proposal === undefined ? json(changes) : proposal),
    pages: async () => f.pages(),
    challenge: async (input) => (log.challenges.push(input), { verdict: typeof verdict === "function" ? verdict(input) : verdict, costCents: 20 }),
    syncStartMessage: async (dossiers) => (outage("sync"), log.synced.push(dossiers)),
    setPaused: async (value) => log.paused.push(value),
    deleteOldSessions: async (before) => (log.deletedBefore = before),
  };
  const repo = {
    read: async () => ({ ...structuredClone(stored), head: "h" }),
    write: async (files) => (pending = files),
    verify: async () => verifies,
    restore: async () => (log.restored++, (pending = null)),
    commit: async (files, message) => {
      if (moved-- > 0) return "moved";
      log.commits.push({ files: Object.keys(files), message, contents: files });
      const next = structuredClone(stored);
      for (const [path, text] of Object.entries(files)) {
        if (path === "content/record/state.json") next.state = JSON.parse(text);
        if (path === "content/dossiers/test-topic.json") next.dossiers = [JSON.parse(text)];
      }
      stored = next;
      return "ok";
    },
    confirmLive: async () => (log.liveChecks++, live),
  };
  const publish = () => publishOnce({
    service, repo, now: () => NOW, notify: async (notice) => (outage("notify"), log.notices.push(notice)),
    config: { mode, startAfter, limits: { monthlyPauseCents: 7500 } }, sources: f.sources, newsQuestions: { "test-topic": [] },
  });
  return { publish, log, stored: () => stored, pending: () => pending };
}
const DOSSIER = "content/dossiers/test-topic.json";
const STATE = "content/record/state.json";

test("publishes a change that passes every check", async () => {
  const w = world();
  const result = await w.publish();
  assert.equal(result.published.length, 1);
  assert.deepEqual(w.log.commits.map(({ files }) => files), [[DOSSIER, STATE], [STATE]], "the change, then the sent notice");
  assert.equal(w.log.commits[0].message, "Update record: Test topic");
  assert.equal(w.stored().dossiers[0].documented[0].text, f.change().after.text);
  assert.equal(w.stored().dossiers[0].revisions[0].id, result.published[0]);
  assert.equal(w.stored().dossiers[0].revisions[0].date, "2026-12-26");
  assert.equal(w.stored().state.lastChecked, run().endedAt);
  assert.deepEqual(w.stored().state.spendCents, { "2026-12": 120 });
  assert.equal(w.log.notices.length, 1);
  assert.match(w.log.notices[0].text, new RegExp(result.published[0]));
  assert.equal(w.log.liveChecks, 1);
  assert.equal(w.log.synced.at(-1)[0].documented[0].text, f.change().after.text, "the next run starts from the new text");
  assert.ok(w.log.commits[0].contents[DOSSIER].endsWith("}\n"));
});

test("the challenger judges every word that would be published", async () => {
  const w = world();
  await w.publish();
  assert.deepEqual(Object.keys(w.log.challenges[0]).sort(), ["action", "current", "evidence", "proposed", "publicSummary"]);
  assert.equal(w.log.challenges[0].publicSummary, f.change().reason);
});

test("a new claim is judged against the claims already there", async () => {
  const w = world({ changes: [f.addChange("Documented", [f.cite(f.COURT)])] });
  await w.publish();
  assert.ok(w.log.challenges[0].existingClaims.some(({ text }) => text === f.dossier().consensus[0].text));
});

test("any doubt stops a change", async () => {
  const doubts = ["supported", "labelCorrect", "neutral", "peopleSafe", "matters"].map((key) => ({ ...GOOD, castsDoubtOnCurrent: false, [key]: false }));
  for (const verdict of [...doubts, null]) {
    const w = world({ verdict });
    const result = await w.publish();
    assert.deepEqual(result.published, []);
    assert.equal(result.rejected.length, 1);
    assert.deepEqual(w.log.commits.map(({ files }) => files), [[STATE]]);
    assert.deepEqual(w.log.notices, []);
  }
});

test("a genuine challenge that fails flags the claim", async () => {
  const w = world({ verdict: { ...GOOD, neutral: false } });
  await w.publish();
  const flag = w.stored().dossiers[0].documented[0].flag;
  assert.equal(flag.since, "2026-12-26");
  assert.ok(!flag.reason.includes(f.change().reason), "unchecked wording is not published");
  assert.equal(w.stored().dossiers[0].documented[0].text, f.dossier().documented[0].text);
});

test("a genuine challenge that breaks a code rule also flags the claim", async () => {
  const w = world({ changes: [f.change({ evidence: [f.cite(f.PEW)] })] });
  await w.publish();
  assert.ok(w.stored().dossiers[0].documented[0].flag);
});

test("an invented passage never flags a claim or costs a second check", async () => {
  const w = world({ changes: [f.change({ evidence: [f.cite(f.COURT, "the court struck down the entire policy for good today")] })] });
  await w.publish();
  assert.equal(w.stored().dossiers[0].documented[0].flag, undefined);
  assert.equal(w.log.challenges.length, 0);
});

test("a change the owner undid is neither published nor flagged", async () => {
  const state = f.state();
  state.undone.push({ slug: "test-topic", claimId: "policy-status", action: "revise", text: "x", urls: [f.COURT] });
  const w = world({ state });
  await w.publish();
  assert.equal(w.log.challenges.length, 0);
  assert.deepEqual(w.stored().dossiers[0], f.dossier());
});

test("confirming a flagged claim needs a verdict without doubt", async () => {
  const dossier = f.dossier();
  dossier.documented[0].flag = { since: "2026-12-01", reason: "r" };
  const changes = [f.change({ action: "confirm", after: null })];
  const doubtful = world({ dossier, changes });
  await doubtful.publish();
  assert.ok(doubtful.stored().dossiers[0].documented[0].flag);
  const clear = world({ dossier, changes, verdict: { ...GOOD, castsDoubtOnCurrent: false } });
  const result = await clear.publish();
  assert.equal(clear.stored().dossiers[0].documented[0].flag, undefined);
  assert.deepEqual(result.published, [], "nothing readers see was reworded");
  assert.deepEqual(clear.log.notices, []);
});

test("two removals cannot empty a tier", async () => {
  const remove = (claimId) => f.change({ action: "remove", claimId, before: f.current(f.dossier(), claimId), after: null });
  const w = world({ changes: [remove("policy-status"), remove("policy-scope")] });
  const result = await w.publish();
  assert.equal(result.published.length, 1);
  assert.equal(w.stored().dossiers[0].documented.length, 1);
});

test("a quiet day records the check and tells nobody", async () => {
  const w = world({ changes: [] });
  await w.publish();
  assert.deepEqual(w.log.commits.map(({ files, message }) => [files, message]), [[[STATE], "Record checked, no changes"]]);
  assert.equal(w.stored().state.lastChecked, run().endedAt);
  assert.deepEqual(w.log.notices, []);
});

test("failed runs and bad proposals are counted but check nothing", async () => {
  for (const options of [{ runs: [run({ status: "failed" })] }, { proposal: "nope" }, { proposal: null }]) {
    const w = world(options);
    await w.publish();
    assert.equal(w.stored().state.lastChecked, null);
    assert.deepEqual(w.stored().state.handledRuns, ["s1"]);
    assert.deepEqual(w.stored().state.spendCents, { "2026-12": 100 });
    assert.equal(w.log.liveChecks, 0);
  }
});

test("a change that breaks the site is not published", async () => {
  const w = world({ verifies: false });
  const result = await w.publish();
  assert.deepEqual(result.published, []);
  assert.equal(w.log.restored, 1);
  assert.deepEqual(w.log.commits.map(({ files }) => files), [[STATE], [STATE]]);
  assert.deepEqual(w.stored().state.handledRuns, ["s1"]);
  assert.equal(w.stored().state.lastChecked, null);
  assert.equal(w.log.notices.length, 1);
});

test("starts over once when the branch moved, without paying twice", async () => {
  const once = world({ moved: 1 });
  assert.equal((await once.publish()).published.length, 1);
  assert.equal(once.log.challenges.length, 1);
  const twice = world({ moved: 2 });
  assert.deepEqual((await twice.publish()).published, []);
  assert.deepEqual(twice.log.commits.map(({ files }) => files), [[STATE]], "only the spending is saved");
  assert.deepEqual(twice.stored().state.handledRuns, [], "the next job tries again");
  assert.deepEqual(twice.log.notices, []);
});

test("an interrupted report does not publish twice", async () => {
  const w = world();
  await w.publish();
  const again = await w.publish();
  assert.deepEqual(again.published, []);
  assert.equal(w.log.commits.length, 2);
  assert.equal(w.log.notices.length, 1);
});

test("handles waiting runs oldest first", async () => {
  const w = world({ changes: [], runs: [run({ sessionId: "new", endedAt: "2026-12-26T12:00:00Z" }), run({ sessionId: "old", endedAt: "2026-12-25T12:00:00Z" })] });
  await w.publish();
  assert.deepEqual(w.stored().state.handledRuns, ["new", "old"]);
});

test("tells the owner when the live site did not update", async () => {
  const w = world({ live: false });
  await w.publish();
  assert.ok(w.log.notices.some(({ text }) => /live site/.test(text)));
});

test("a trial saves its results and never checks or claims the live site", async () => {
  const w = world({ mode: "trial" });
  await w.publish();
  assert.equal(w.log.liveChecks, 0);
  assert.deepEqual(w.log.notices, []);
  const path = w.log.commits[0].files.find((file) => file.startsWith("content/record/trial/"));
  const report = JSON.parse(w.log.commits[0].contents[path]);
  assert.equal(report.results[0].published, true);
  assert.equal(report.costCents, 120);
});

test("reaching the monthly limit pauses, and a new month resumes", async () => {
  const state = { ...f.state(), spendCents: { "2026-12": 7450 } };
  const w = world({ state, changes: [], runs: [], spent: 7550 });
  await w.publish();
  assert.deepEqual(w.log.paused, [true]);
  assert.equal(w.stored().state.paused, "budget");
  assert.ok(w.log.notices.some(({ text }) => /limit/.test(text)));
  const next = world({ runs: [], spent: 0, state: { ...f.state(), paused: "budget", spendCents: { "2026-11": 7600 } } });
  await next.publish();
  assert.deepEqual(next.log.paused, [false]);
  assert.equal(next.stored().state.paused, null);
});

test("nothing waiting means nothing committed", async () => {
  const w = world({ runs: [] });
  assert.deepEqual(await w.publish(), { published: [], rejected: [] });
  assert.deepEqual(w.log.commits, []);
  assert.equal(w.log.deletedBefore.toISOString().slice(0, 10), "2026-09-27");
});

test("a notice survives an outage and is sent once", async () => {
  for (const fail of [{ sync: 1 }, { notify: 1 }]) {
    const w = world({ fail });
    await assert.rejects(w.publish(), /is down/);
    await w.publish();
    await w.publish();
    assert.equal(w.log.notices.length, 1);
    assert.deepEqual(w.stored().state.outbox, []);
    assert.equal(w.log.commits.filter(({ files }) => files.includes(DOSSIER)).length, 1);
  }
});

test("spending comes from the service, so failed attempts count and stop at the limit", async () => {
  const w = world({ spent: 7600 });
  await w.publish();
  assert.equal(w.log.challenges.length, 0, "no more reviews are bought");
  assert.deepEqual(w.stored().state.spendCents, { "2026-12": 7600 });
  assert.equal(w.stored().state.paused, "budget");
  assert.deepEqual(w.stored().state.handledRuns, [], "the run waits");
});

test("the same new claim from two runs is published once", async () => {
  const w = world({ changes: [f.addChange("Documented", [f.cite(f.COURT)])], runs: [run(), run({ sessionId: "s2" })] });
  assert.equal((await w.publish()).published.length, 1);
  assert.equal(w.stored().dossiers[0].documented.length, 3);
});

test("the owner hears when live checks have never worked", async () => {
  const w = world({ runs: [], startAfter: "2026-12-20T00:00:00Z" });
  await w.publish();
  assert.match(w.log.notices[0].text, /48 hours/);
});
