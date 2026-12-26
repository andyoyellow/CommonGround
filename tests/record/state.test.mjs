import assert from "node:assert/strict";
import test from "node:test";
import { setSpend, dueNotices, markHandled, month, pacificDay, pauseDecision } from "../../scripts/record/state.mjs";
import * as f from "../helpers/record-fixtures.mjs";

const at = (iso) => new Date(iso);
const noon = at("2026-12-26T20:00:00Z");

test("months and days follow Pacific time", () => {
  assert.equal(month(at("2027-01-01T07:30:00Z")), "2026-12");
  assert.equal(month(at("2027-01-01T08:30:00Z")), "2027-01");
  assert.equal(pacificDay(at("2027-01-01T07:30:00Z")), "2026-12-31");
});

test("spending is recorded per month", () => {
  const state = setSpend(f.state(), 150.5, noon);
  assert.deepEqual(state.spendCents, { "2026-12": 150.5 });
  assert.deepEqual(setSpend(state, 10, at("2027-01-05T20:00:00Z")).spendCents, { "2026-12": 150.5, "2027-01": 10 });
  assert.deepEqual(setSpend(f.state(), 0, noon), f.state(), "no spending changes nothing");
  assert.throws(() => setSpend(state, NaN, noon), /cost/);
  assert.throws(() => setSpend(state, -1, noon), /cost/);
});

test("pauses at the monthly limit and resumes the next month", () => {
  const spent = (cents, paused = null) => ({ ...f.state(), spendCents: { "2026-12": cents }, paused });
  assert.equal(pauseDecision(spent(7499), noon, 7500), "none");
  assert.equal(pauseDecision(spent(7500), noon, 7500), "pause");
  assert.equal(pauseDecision(spent(7600, "budget"), noon, 7500), "none");
  assert.equal(pauseDecision(spent(7600, "budget"), at("2027-01-02T20:00:00Z"), 7500), "resume");
  assert.equal(pauseDecision(spent(7600, "owner"), at("2027-01-02T20:00:00Z"), 7500), "none");
  assert.equal(pauseDecision(spent(7600, "owner"), noon, 7500), "none");
});

test("only a completed run moves the check date", () => {
  const done = markHandled(f.state(), "s1", { completedAt: "2026-12-26T12:10:00Z" });
  assert.equal(done.lastChecked, "2026-12-26T12:10:00Z");
  const failed = markHandled(done, "s2", {});
  assert.equal(failed.lastChecked, "2026-12-26T12:10:00Z");
  assert.deepEqual(failed.handledRuns, ["s2", "s1"]);
  assert.equal(markHandled(done, "s3", { completedAt: "2026-12-25T12:00:00Z" }).lastChecked, "2026-12-26T12:10:00Z", "an older run never moves it back");
  let many = f.state();
  for (let i = 0; i < 120; i++) many = markHandled(many, `r${i}`, {});
  assert.equal(many.handledRuns.length, 100);
  assert.equal(many.handledRuns[0], "r119");
});

test("notices go out once, until their condition clears", () => {
  const healthy = { ...f.state(), lastChecked: "2026-12-26T12:00:00Z" };
  assert.deepEqual(dueNotices(healthy, [f.dossier()], noon).due, []);
  assert.deepEqual(dueNotices(f.state(), [f.dossier()], noon).due, [], "nothing is late before the first run");

  const late = { ...healthy, lastChecked: "2026-12-24T19:00:00Z" };
  const first = dueNotices(late, [f.dossier()], noon);
  assert.equal(first.due.length, 1);
  assert.match(first.due[0].text, /48 hours/);
  assert.deepEqual(dueNotices({ ...late, notified: first.notified }, [f.dossier()], noon).due, []);
  assert.deepEqual(dueNotices({ ...healthy, notified: first.notified }, [f.dossier()], noon).notified, {});
  assert.deepEqual(dueNotices({ ...late, paused: "owner" }, [f.dossier()], noon).due, [], "a pause is not a fault");
});

test("a flag older than 14 days needs the owner", () => {
  const healthy = { ...f.state(), lastChecked: "2026-12-26T12:00:00Z" };
  const flagged = (since) => {
    const dossier = f.dossier();
    dossier.documented[0].flag = { since, reason: "r" };
    dossier.commonGroundFlag = { since: "2026-12-20", reason: "r" };
    return [dossier];
  };
  assert.deepEqual(dueNotices(healthy, flagged("2026-12-12"), noon).due, []);
  const { due } = dueNotices(healthy, flagged("2026-12-11"), noon);
  assert.equal(due.length, 1);
  assert.match(due[0].text, /policy is blocked/i);
});

test("checks that never finish count as missed from the start date", () => {
  assert.equal(dueNotices(f.state(), [f.dossier()], noon, "2026-12-24T19:00:00Z").due.length, 1);
  assert.deepEqual(dueNotices(f.state(), [f.dossier()], noon, "2026-12-25T19:00:00Z").due, []);
});
