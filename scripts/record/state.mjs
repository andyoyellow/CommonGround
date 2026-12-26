// Decisions that depend on time and money: monthly spending, pausing, and when
// the owner hears about something. No reading or writing happens here.
import { COMMON_GROUND, COMMON_TITLE, TIER_KEYS } from "./claims.mjs";

const HOUR = 3_600_000;
const KEEP_RUNS = 100;
const pacific = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" });

/** "2026-12-31" in Pacific time. */
export const pacificDay = (date) => pacific.format(date);
export const month = (date) => pacificDay(date).slice(0, 7);

/** Records what the service says this month has cost so far. */
export function setSpend(state, cents, date) {
  if (!Number.isFinite(cents) || cents < 0) throw new Error(`Unusable cost: ${cents}`);
  const key = month(date);
  return (state.spendCents[key] ?? 0) === cents ? state : { ...state, spendCents: { ...state.spendCents, [key]: cents } };
}

/** A pause the owner chose always stays. */
export function pauseDecision(state, date, limitCents) {
  const overLimit = (state.spendCents[month(date)] ?? 0) >= limitCents;
  if (state.paused === null && overLimit) return "pause";
  if (state.paused === "budget" && !overLimit) return "resume";
  return "none";
}

/** Without `completedAt` the run failed: it is handled, but nothing was checked. */
export function markHandled(state, sessionId, { completedAt } = {}) {
  const newer = completedAt && (!state.lastChecked || Date.parse(completedAt) > Date.parse(state.lastChecked));
  return {
    ...state,
    lastChecked: newer ? completedAt : state.lastChecked,
    handledRuns: [sessionId, ...state.handledRuns.filter((id) => id !== sessionId)].slice(0, KEEP_RUNS),
  };
}

function flags(dossier) {
  const claims = Object.values(TIER_KEYS).flatMap((key) => dossier[key]);
  const summary = { id: COMMON_GROUND, title: COMMON_TITLE, flag: dossier.commonGroundFlag };
  return [summary, ...claims].filter(({ flag }) => flag).map(({ id, title, flag }) => ({ id, title, since: flag.since }));
}

/** Notices to send now, and the updated memory of which were already sent. Until a first check, `startAfter` starts the clock. */
export function dueNotices(state, dossiers, date, startAfter = null) {
  const active = new Map();
  const since = state.lastChecked ?? startAfter;
  if (state.paused === null && since && date - Date.parse(since) > 48 * HOUR) {
    active.set("missed-runs", `No check has finished in more than 48 hours. ${state.lastChecked ? `The last one finished at ${since}.` : `None has finished since checks began at ${since}.`}`);
  }
  for (const dossier of dossiers) {
    for (const { id, title, since } of flags(dossier)) {
      const age = Date.parse(pacificDay(date)) - Date.parse(since);
      if (age > 14 * 24 * HOUR) active.set(`flag:${dossier.slug}/${id}`, `"${title}" in ${dossier.shortTitle} has been marked "May be out of date" since ${since}. It needs your decision.`);
    }
  }
  return {
    due: [...active].filter(([key]) => !state.notified[key]).map(([key, text]) => ({ key, text })),
    notified: Object.fromEntries([...active.keys()].map((key) => [key, state.notified[key] ?? pacificDay(date)])),
  };
}
