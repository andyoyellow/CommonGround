// Turns finished research runs into published changes. Anything unclear means
// nothing publishes. The service, repository and notices are passed in, so this
// file holds the order of the steps and no network or git code.
import { applyChange, changeId, flagClaim } from "./apply.mjs";
import { claimFlag, currentClaim, sameClaim, TIER_KEYS } from "./claims.mjs";
import { checkChange, parseProposal, rejectConflicts, wasUndone } from "./rules.mjs";
import { dueNotices, markHandled, month, pacificDay, pauseDecision, setSpend } from "./state.mjs";

const DAY = 86_400_000;
const STATE_PATH = "content/record/state.json";
const dossierPath = (slug) => `content/dossiers/${slug}.json`;
export const asFile = (value) => `${JSON.stringify(value, null, 2)}\n`;
export const FLAG_REASON = "A newer source appears to conflict with this. A replacement has not passed our checks yet.";

/** A rejected change may still show the current text is doubtful, if its quotes are real. */
function mayFlag(change, check, dossier, state) {
  return check.passageGenuine && change.claimId !== null && change.action !== "confirm" &&
    sameClaim(change.before, currentClaim(dossier, change.claimId)) && !wasUndone(change, state.undone);
}

function verdictProblems(change, verdict) {
  if (!verdict) return ["the second review gave no usable answer"];
  const problems = ["supported", "labelCorrect", "neutral", "peopleSafe", "matters"].filter((key) => verdict[key] !== true);
  if (change.action === "confirm" && verdict.castsDoubtOnCurrent !== false) problems.push("castsDoubtOnCurrent");
  return problems.map((key) => `the second review failed "${key}"`);
}

/** Everything the second reviewer judges: all the text that would be published, and why it is needed. */
export function challengeInput({ action, before, after, reason, evidence }, dossier) {
  return {
    action, current: before, proposed: after, evidence,
    ...(action !== "confirm" && { publicSummary: reason }),
    ...(action === "add" && {
      existingClaims: Object.entries(TIER_KEYS).flatMap(([tier, key]) => dossier[key].map(({ title, text }) => ({ title, text, tier }))),
    }),
  };
}

/** Checks a run against fresh data and works out the new files. Writes nothing. */
async function evaluate(run, { service, sources, newsQuestions, now }, fresh, reviews) {
  const outcome = { dossiers: new Map(fresh.dossiers.map((d) => [d.slug, d])), touched: new Set(), results: [], completed: false };
  if (run.status !== "completed") return { ...outcome, problem: "the research run did not finish" };

  let proposal;
  try {
    proposal = parseProposal(await loadOnce(reviews, "proposal", () => service.proposal(run.sessionId)) ?? "", [...outcome.dossiers.keys()]);
  } catch (error) {
    if (!error.message.startsWith("Invalid proposal")) throw error;
    return { ...outcome, problem: error.message };
  }
  const pages = proposal.changes.length ? await loadOnce(reviews, "pages", () => service.pages(run.sessionId)) : new Map();
  const conflicts = rejectConflicts(proposal.changes);

  for (const [index, change] of proposal.changes.entries()) {
    const dossier = outcome.dossiers.get(change.slug);
    const result = { index, change, reasons: [], verdict: null, published: null, flagged: false };
    outcome.results.push(result);
    if (conflicts.has(index)) {
      result.reasons.push("another change in this run targets the same claim");
      continue;
    }
    const check = checkChange(change, { dossier, sources, pages, state: fresh.state, newsQuestions: newsQuestions[change.slug] ?? [] });
    result.reasons.push(...check.reasons);
    const flaggable = mayFlag(change, check, dossier, fresh.state);
    if (!check.ok && !flaggable) continue;

    const review = await loadOnce(reviews, index, () => service.challenge(challengeInput(change, dossier)));
    result.verdict = review.verdict;
    result.reasons.push(...verdictProblems(change, review.verdict));

    if (!result.reasons.length) {
      const id = changeId(run.sessionId, index);
      outcome.dossiers.set(change.slug, applyChange(dossier, change, { date: pacificDay(now()), id }));
      outcome.touched.add(change.slug);
      result.published = id;
    } else if (flaggable && review.verdict?.castsDoubtOnCurrent === true && !claimFlag(dossier, change.claimId)) {
      outcome.dossiers.set(change.slug, flagClaim(dossier, change.claimId, { since: pacificDay(now()), reason: FLAG_REASON }));
      outcome.touched.add(change.slug);
      result.flagged = true;
    }
  }
  return { ...outcome, completed: true };
}

/** Paid or slow lookups happen once per run, even if the branch moves and we start over. */
async function loadOnce(cache, key, load) {
  if (!cache.has(key)) cache.set(key, await load());
  return cache.get(key);
}

function trialReport(run, outcome, costCents) {
  return {
    sessionId: run.sessionId,
    endedAt: run.endedAt,
    costCents,
    problem: outcome.problem ?? null,
    results: outcome.results.map(({ published, ...rest }) => ({ ...rest, published: Boolean(published) })),
  };
}

async function handleRun(run, deps) {
  const { repo, service, now, config } = deps;
  const reviews = new Map();
  for (let attempt = 0; attempt < 2; attempt++) {
    const fresh = await repo.read();
    if (fresh.state.handledRuns.includes(run.sessionId)) return null;

    let outcome = await evaluate(run, deps, fresh, reviews);
    const costCents = run.costCents + [...reviews.values()].reduce((sum, value) => sum + (value?.costCents ?? 0), 0);
    let files = Object.fromEntries([...outcome.touched].map((slug) => [dossierPath(slug), asFile(outcome.dossiers.get(slug))]));

    if (outcome.touched.size) {
      await repo.write(files);
      if (!(await repo.verify())) {
        await repo.restore();
        files = {};
        for (const result of outcome.results) if (result.published || result.flagged) result.reasons.push("the site's own tests or build rejected it");
        outcome = { ...outcome, completed: false, broke: true, touched: new Set(), results: outcome.results.map((r) => ({ ...r, published: null, flagged: false })) };
      }
    }

    const spent = setSpend(fresh.state, await service.monthSpend(), now());
    const state = withNotices(markHandled(spent, run.sessionId, outcome.completed ? { completedAt: run.endedAt } : {}), changeNotices(run, outcome), config);
    files[STATE_PATH] = asFile(state);
    if (config.mode === "trial") files[`content/record/trial/${run.endedAt.slice(0, 10)}-${run.sessionId}.json`] = asFile(trialReport(run, outcome, costCents));

    const names = [...outcome.touched].map((slug) => outcome.dossiers.get(slug).shortTitle);
    const message = names.length ? `Update record: ${names.join(", ")}` : outcome.completed ? "Record checked, no changes" : "Record check did not finish";
    if ((await repo.commit(files, message, fresh.head)) === "ok") return { ...outcome, state };
  }
  return null;
}

/** Saves pauses, resumes, spending and new notices, only when something changed. */
async function settle({ service, repo, now, config }, extra) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { state, dossiers, head } = await repo.read();
    let next = setSpend(state, await service.monthSpend(), now());
    const messages = [...extra];
    const decision = pauseDecision(next, now(), config.limits.monthlyPauseCents);
    if (decision === "pause") {
      await service.setPaused(true);
      next = { ...next, paused: "budget" };
      messages.push({ key: `budget:${month(now())}`, text: "Automatic checks reached this month's spending limit and are paused until next month." });
    } else if (decision === "resume") {
      await service.setPaused(false);
      next = { ...next, paused: null };
    }
    const { due, notified } = dueNotices(next, dossiers, now(), config.startAfter);
    next = withNotices({ ...next, notified }, [...messages, ...due], config);
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    if ((await repo.commit({ [STATE_PATH]: asFile(next) }, "Update record checker status", head)) === "ok") return;
  }
}

/** Notices wait in the saved state until they are sent, so an outage can't lose one. A trial sends none. */
function withNotices(state, notices, config) {
  if (config.mode !== "live" || !notices.length) return state;
  return { ...state, outbox: [...(state.outbox ?? []), ...notices] };
}

async function sendNotices({ repo, notify }) {
  const { state } = await repo.read();
  const sent = new Set();
  let failure = null;
  for (const notice of state.outbox ?? []) {
    try {
      await notify(notice);
      sent.add(notice.key);
    } catch (error) {
      failure ??= error;
    }
  }
  for (let attempt = 0; sent.size && attempt < 3; attempt++) {
    const fresh = await repo.read();
    const outbox = fresh.state.outbox.filter(({ key }) => !sent.has(key));
    if ((await repo.commit({ [STATE_PATH]: asFile({ ...fresh.state, outbox }) }, "Record sent notices", fresh.head)) === "ok") break;
  }
  if (failure) throw failure;
}

function changeNotices(run, outcome) {
  const notices = outcome.results.filter(({ published, change }) => published && change.action !== "confirm").map(({ published, change }) => ({
    key: `change:${published}`,
    text: `Published change ${published} in ${outcome.dossiers.get(change.slug).shortTitle}: ${change.reason}\n\nBefore: ${change.before?.text ?? "(new claim)"}\n\nAfter: ${change.after?.text ?? "(removed)"}\n\nSources: ${change.evidence.map(({ url }) => url).join(" ")}\n\nTo reverse it, run the "Record updater" workflow with action "undo" and this id.`,
  }));
  if (outcome.broke) notices.push({ key: `broke:${run.sessionId}`, text: "A checked change was held back because the site's tests or build failed with it." });
  return notices;
}

export async function publishOnce(deps) {
  const { service, repo, now, config } = deps;
  const live = config.mode === "live";
  const published = [];
  const rejected = [];
  const notices = [];
  const errors = [];
  /** One step failing must not stop the later ones. The first error is thrown at the end. */
  const step = (work) => work().catch((error) => void errors.push(error));

  await step(async () => {
    if ((await service.monthSpend()) >= config.limits.monthlyPauseCents) return; // buy nothing more this month
    const { state } = await repo.read();
    const waiting = (await service.finishedRuns()).filter(({ sessionId }) => !state.handledRuns.includes(sessionId));
    waiting.sort((a, b) => Date.parse(a.endedAt) - Date.parse(b.endedAt));
    for (const run of waiting) {
      await step(async () => {
        const outcome = await handleRun(run, deps);
        if (!outcome) return;
        for (const { index, change, reasons, published: id } of outcome.results) {
          if (!id) rejected.push({ index, reasons });
          else if (change.action !== "confirm") published.push(id);
        }
        if (outcome.problem) rejected.push({ index: -1, reasons: [outcome.problem] });
        if (live && outcome.completed && !(await repo.confirmLive(outcome.state.lastChecked))) {
          notices.push({ key: `not-live:${run.sessionId}`, text: "The latest record update was saved, but the live site did not show it within 10 minutes. Check the Vercel deployment." });
        }
      });
    }
  });

  await step(() => settle(deps, notices));
  if (live) await step(() => sendNotices(deps));
  await step(async () => service.syncStartMessage((await repo.read()).dossiers));
  await step(async () => service.deleteOldSessions(new Date(now() - 90 * DAY)));
  if (errors.length) throw errors[0];
  return { published, rejected };
}
