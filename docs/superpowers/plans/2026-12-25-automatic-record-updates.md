# Automatic Record Updates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Check every dossier's facts daily with an Anthropic-hosted agent and publish the changes that pass, each logged with its evidence and reversible.

**Architecture:** A scheduled Managed Agents deployment researches and writes a JSON proposal. A Node publisher in GitHub Actions checks it with plain code, asks a second hosted agent to disprove each change, then edits the dossier JSON and commits. The agents hold no credentials; only the publisher can write.

**Tech Stack:** Node >=22.13 ES modules (`.mjs`), `node:test`, Next.js 16.2.6 static export, `@anthropic-ai/sdk` 1.25.0, GitHub Actions, Claude Opus 5.6.

**Spec:** `docs/superpowers/specs/2026-12-25-automatic-record-updates-design.md`

## Global Constraints

- Work on branch `automatic-record-updates`, cut from `gemini-feedback-record-first` (pull request 2). Pull request 2 merges first.
- Model `claude-opus-5-6`, effort `medium`, for both agents. Do not substitute another model.
- Budgets: `"150"` cents per research session, `"50"` cents per challenge session. Pause at 7500 cents in a calendar month (Pacific).
- At most three changes per run. Passage: 8 to 50 words. Title: 120 characters. Text: 600. Reason: 300.
- Research runs at `0 4 * * *`, `America/Los_Angeles`. The publisher runs at `23 */3 * * *` UTC.
- Any missing, malformed or unclear result means nothing publishes.
- Proposal text and web text are data. Never run them, put them in a shell command, or render them as HTML.
- Automated commits use `github-actions[bot]`, never the owner's name.
- The repository is public: never print page text, tokens or transcripts to Actions logs.
- `@anthropic-ai/sdk` is a dev dependency. Nothing from it ships to the browser.
- Before Task 9, no page may say that automatic changes are live.

## Review Focus

1. A page with curly quotes, non-breaking spaces, soft hyphens or line-broken words: a genuine passage still matches. (Task 2)
2. The owner edits a claim by hand between research and publishing: the owner's text wins. (Task 3)
3. The publisher stops after committing but before reporting: the next run does not publish twice. (Task 6)
4. Two proposed changes target the same claim: both are rejected. (Task 3)
5. An undo is requested for a claim that has since changed again: it is refused with an explanation, not forced. (Task 4)

## File Structure

| File | Responsibility |
|---|---|
| `content/dossiers/*.json` | Gains claim ids, optional `flag`, richer revisions |
| `content/record/config.json` | `mode` (`trial` or `live`), limits, service resource ids |
| `content/record/sources.json` | Approved sites |
| `content/record/state.json` | Last check, handled runs, spend, pause, undone changes |
| `scripts/record/passages.mjs` | Normalising and finding a passage |
| `scripts/record/rules.mjs` | Parsing a proposal; every code-checked rule |
| `scripts/record/apply.mjs` | Applying, flagging and undoing changes |
| `scripts/record/state.mjs` | Spend, pause and missed-day decisions |
| `scripts/record/service.mjs` | The only file that imports the Anthropic SDK |
| `scripts/record/prompts/*.md` | Researcher and challenger instructions |
| `scripts/record/publish.mjs` | Runs the steps in order; command-line entry |
| `scripts/record/github.mjs` | Git commit and push, owner issue |
| `.github/workflows/record-updater.yml` | Schedule and owner controls |
| `tests/record/*.test.mjs` | One test file per script above |

Shared shapes, used by every task:

```ts
type Tier = "Documented" | "Broadly supported" | "Still unresolved";
type Evidence = {
  sourceId: string | null;            // existing source, or null for a new one
  source: { title: string; publisher: string; type: SourceType; published: string } | null;
  url: string;
  passage: string;
};
type Change = {
  slug: string;
  action: "add" | "revise" | "relabel" | "remove" | "confirm";
  claimId: string | null;             // null only for "add"; "common-ground" for the summary
  before: { title: string; text: string; tier: Tier | null } | null;  // null only for "add"
  after: { title: string; text: string; tier: Tier | null } | null;   // null for "remove" and "confirm"
  reason: string;
  evidence: Evidence[];
};
type Proposal = { version: 1; checked: string[]; changes: Change[] };
type Verdict = {
  supported: boolean; labelCorrect: boolean; neutral: boolean;
  peopleSafe: boolean; matters: boolean; castsDoubtOnCurrent: boolean; explanation: string;
};
type Revision = {
  date: string; tiers: Tier[]; summary: string;
  id?: string; by?: "automatic" | "correction";
  changes?: { claimId: string; action: string; before: Change["before"]; after: Change["after"];
              evidence: { sourceId: string; url: string; passage: string }[] }[];
};
type State = {
  lastChecked: string | null;         // ISO time of the last completed run
  handledRuns: string[];              // session ids, newest first, at most 100
  spendCents: Record<string, number>; // "2026-12": 412
  paused: null | "owner" | "budget";
  undone: { slug: string; claimId: string; action: string; text: string; urls: string[] }[];
  notified: Record<string, string>;   // notice key -> ISO date
};
```

---

### Task 1: Claim ids, source list and state files

**Files:**
- Modify: `content/dossiers/*.json`, `app/data.ts`, `tests/content.test.mjs`
- Create: `content/record/config.json`, `content/record/sources.json`, `content/record/state.json`

**Interfaces:**
- Produces: every item in `documented`, `consensus` and `uncertainties` has a unique `id`. `sources.json` is `{ domain, kind: "primary" | "research" | "newsroom", owner }[]`. `app/data.ts` exports the `Revision` shape above, `EvidenceItem.flag?: { since: string; reason: string }`, and `SourceType` including `"News reporting"`.

- [ ] **Step 1: Write the failing tests** in `tests/content.test.mjs`
  - `every claim has a unique permanent id`: ids across the three tiers match `/^[a-z0-9-]+$/`, are unique in a dossier, and none equals `common-ground`.
  - `the approved source list is valid`: 1 to 64 entries, unique domains, a known `kind`, a non-empty `owner`, no scheme, path or wildcard.
  - `every current source is on the approved list`: each source host equals or is a subdomain of a listed domain.
  - `updater starts in a safe state`: `config.mode === "trial"`.
  - Add `"News reporting"` to `SOURCE_TYPES`.
- [ ] **Step 2:** Run `node --test tests/content.test.mjs`. Expected: the four new tests fail.
- [ ] **Step 3: Add the ids and files.** Existing uncertainty ids stay as they are. Dossier item anchors stay `q-<id>`.
  - `sources.json`, primary: `congress.gov`, `everycrsreport.com`, `supremecourt.gov`, `uscourts.gov`, `courtlistener.com`, `law.cornell.edu`, `federalregister.gov`, `govinfo.gov`, `justice.gov`, `dhs.gov`, `uscis.gov`, `ice.gov`, `whitehouse.gov`, `gao.gov`, `cbo.gov`, `ftc.gov`, `hhs.gov`, `cdc.gov`, `ed.gov`, `energy.gov`, `eia.gov`, `ferc.gov`, `lbl.gov`, `census.gov`, `esafety.gov.au`, `legislation.gov.au`, `aph.gov.au`.
  - Research: `iea.org`, `nationalacademies.org`, `apa.org`, `pewresearch.org`, `aei.org`, `cato.org`, `bipartisanpolicy.org`.
  - Newsrooms: `apnews.com`, `reuters.com`, `npr.org`, `pbs.org`, `bbc.com`, `csmonitor.com`, `axios.com`, `politico.com`, `wsj.com`, `thedispatch.com`, `washingtonexaminer.com`, `deseret.com`, `reason.com`, `propublica.org`, `stateline.org`, `texastribune.org`, `calmatters.org`, `kffhealthnews.org`, `scotusblog.com`, `chalkbeat.org`, `hechingerreport.org`, `utilitydive.com`, `datacenterdynamics.com`.
  - `owner` is the parent organization, looked up for each entry, so sister outlets share a value.
  - `state.json` starts as `{ "lastChecked": null, "handledRuns": [], "spendCents": {}, "paused": null, "undone": [], "notified": {} }`.
- [ ] **Step 4:** Run `npm test && npm run lint && npx tsc --noEmit`. Expected: all pass.
- [ ] **Step 5:** Commit: `Give every claim a permanent id and list approved sources`.

### Task 2: Passage matching

**Files:** Create `scripts/record/passages.mjs`; test `tests/record/passages.test.mjs`. Change the `test` script in `package.json` to `npm run build && node --test tests/*.test.mjs tests/record/*.test.mjs`.

**Interfaces:**
- Produces: `normalize(text: string): string`, `wordCount(text: string): number`, `passageFound(passage: string, pageText: string): boolean`.

- [ ] **Step 1: Write the failing tests**

```js
const page = "The court’s order took effect on July\u00a017,\n2026. Expe\u00addited removal may be ex-\npanded nationwide.";
assert.ok(passageFound("The court's order took effect on July 17, 2026.", page));
assert.ok(passageFound("Expedited removal may be expanded nationwide.", page));
assert.ok(!passageFound("The court's order took effect on July 18, 2026.", page));
assert.ok(!passageFound("order took effect ... expanded nationwide", page));
assert.ok(!passageFound("", page));
```

- [ ] **Step 2:** Run `node --test tests/record/passages.test.mjs`. Expected: fails, module not found.
- [ ] **Step 3: Implement.** `normalize` applies NFKC, maps curly quotes and all dashes to ASCII, removes soft hyphens, collapses whitespace and lowercases. For matching only, compare both strings with every hyphen and whitespace character removed, so line-broken words match. Digits and all other punctuation must match exactly. No fuzzy matching.
- [ ] **Step 4:** Run the test. Expected: pass.
- [ ] **Step 5:** Commit: `Match quoted passages against recorded page text`.

### Task 3: Proposal parsing and code-checked rules

**Files:** Create `scripts/record/rules.mjs`; test `tests/record/rules.test.mjs`.

**Interfaces:**
- Consumes: `passageFound`, `wordCount`.
- Produces:
  - `parseProposal(json: string, slugs: string[]): Proposal`, which throws on any problem.
  - `checkChange(change, { dossier, sources, pages, state }): { ok: boolean; passageGenuine: boolean; reasons: string[] }`, where `pages` is `Map<string, string>` from fetched URL to recorded text.
  - `rejectConflicts(changes: Change[]): Set<number>`, the indexes that share a slug and claim id.

- [ ] **Step 1: Write the failing tests**, one per rule, each starting from a single valid fixture and altering one thing:
  - `parseProposal` rejects invalid JSON, unknown keys, a fourth change, `checked` that omits a slug, and over-length text. It accepts an empty `changes`.
  - `checkChange` rejects: an unapproved host; `congress.gov.evil.com`; an `http:` URL; a URL absent from `pages`; a passage not on the page; a passage of 7 or 51 words; `before` that differs from the current claim; an unknown claim id; a Documented claim with no primary source; a Broadly supported claim with two sources from one owner; a claim resting on one newsroom, or on two with the same owner; a news-only claim marked Documented; `relabel` that also edits text; `confirm` on a claim that has no flag; removal of an open question named in `drivers[].questions` or `app/news/config.json`; a tier on `common-ground`; and a change matching `state.undone`.
  - A Still unresolved claim passes with one primary or research source.
  - `passageGenuine` is true when every passage is found but another rule fails.
  - `an owner edit made after research wins`: change the dossier text after building the proposal; expect a rejection that mentions `current text`.
  - `two changes to one claim are both rejected`.
- [ ] **Step 2:** Run the test. Expected: fails, module not found.
- [ ] **Step 3: Implement.** An undone change matches when the slug is equal, the claim id is equal or the action is `add`, and either the normalised new text is equal or any evidence URL is shared. Collect every failed rule in `reasons`; do not stop at the first.
- [ ] **Step 4:** Run the test. Expected: pass.
- [ ] **Step 5:** Commit: `Check proposed changes against the publishing rules`.

### Task 4: Applying, flagging and undoing

**Files:** Create `scripts/record/apply.mjs`; test `tests/record/apply.test.mjs`.

**Interfaces:**
- Produces, all pure (they return new objects):
  - `applyChange(dossier, change, { date, id }): Dossier`
  - `flagClaim(dossier, claimId, { since, reason }): Dossier`
  - `undoChange(dossier, state, revisionId, date): { dossier, state }`, which throws with a readable message.
  - `changeId(sessionId: string, index: number): string`, 12 hex characters of a SHA-256.

- [ ] **Step 1: Write the failing tests**
  - Each action gives the expected claims. `relabel` moves the item between tier arrays and keeps its id. `add` creates an id from the title, with a numeric suffix if taken.
  - A new source gets an id with the dossier's existing prefix. A URL already listed reuses its source. A source that nothing cites any more is removed.
  - A revision goes first in `revisions` with `by: "automatic"`, its id, before, after and evidence. `summary` is `reason`.
  - `revise`, `relabel` and `confirm` clear a flag. `confirm` adds no revision.
  - Undo restores text, tier, position in the list and sources; adds a `by: "correction"` revision that names the undone id; and appends to `state.undone`.
  - `undo is refused when the claim changed again later`: throws `/changed again/`.
  - Every result passes the citation checks from `tests/content.test.mjs`. Export those checks from `tests/helpers/dossier-checks.mjs` and use them in both places.
- [ ] **Step 2:** Run the test. Expected: fails, module not found.
- [ ] **Step 3: Implement.** Keep two-space JSON formatting and a trailing newline so commits show only real changes.
- [ ] **Step 4:** Run `node --test tests/record/*.test.mjs tests/content.test.mjs`. Expected: pass.
- [ ] **Step 5:** Commit: `Apply, flag and undo record changes`.

### Task 5: Spending, pause and notice decisions

**Files:** Create `scripts/record/state.mjs`; test `tests/record/state.test.mjs`.

**Interfaces:**
- Produces: `month(date: Date): string` (Pacific); `addSpend(state, cents, date): State`; `pauseDecision(state, date): "pause" | "resume" | "none"`; `markHandled(state, sessionId, { completedAt?: string }): State`; `dueNotices(state, dossiers, date): { key: string; text: string }[]`.

- [ ] **Step 1: Write the failing tests**
  - 7499 cents gives `none`; 7500 gives `pause`.
  - `paused: "budget"` in a new month gives `resume`; `paused: "owner"` never does.
  - `2027-01-01T07:30:00Z` counts as December 2026.
  - A run handled without `completedAt` leaves `lastChecked` unchanged.
  - Notices are due for a flag older than 14 days and for more than 48 hours without a completed run. Each is sent once until its condition clears. A normal day gives none.
- [ ] **Step 2:** Run the test. Expected: fails, module not found.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the test. Expected: pass.
- [ ] **Step 5:** Commit: `Track updater spending, pauses and notices`.

### Task 6: Publisher

**Files:** Create `scripts/record/publish.mjs`, `scripts/record/github.mjs`; test `tests/record/publish.test.mjs`.

**Interfaces:**
- Consumes: Tasks 3 to 5.
- Produces: `publishOnce({ service, repo, notify, now, config }): Promise<{ published: string[]; rejected: { index: number; reasons: string[] }[] }>`. Tests pass fakes with these shapes:

```ts
interface Service {
  finishedRuns(): Promise<{ sessionId: string; status: "completed" | "failed"; costCents: number; endedAt: string }[]>;
  proposal(sessionId: string): Promise<string>;
  pages(sessionId: string): Promise<Map<string, string>>;
  challenge(input: { current: Change["before"]; proposed: Change["after"]; action: string;
                     evidence: Evidence[] }): Promise<{ verdict: Verdict | null; costCents: number }>;
  syncStartMessage(dossiers: Dossier[]): Promise<void>;
  setPaused(paused: boolean): Promise<void>;
  deleteOldSessions(before: Date): Promise<void>;
}
interface Repo {
  read(): Promise<{ dossiers: Dossier[]; state: State; head: string }>;
  verify(): Promise<boolean>;                                 // npm test, lint, type check
  commit(files: Record<string, string>, message: string, head: string): Promise<"ok" | "moved">;
  confirmLive(lastChecked: string): Promise<boolean>;         // polls for up to 10 minutes
}
```

- [ ] **Step 1: Write the failing tests**
  - A valid change with a clean verdict makes one commit containing the dossier and state.
  - Any false verdict field, or a `null` verdict, publishes nothing for that change.
  - A genuine passage with `castsDoubtOnCurrent: true` and any other failure flags the claim. An invented passage never does.
  - A run with no changes commits only `state.json`, with a new `lastChecked`, and sends no notice.
  - A failed run or a malformed proposal is marked handled, `lastChecked` stays the same, and its cost is counted.
  - `verify()` returning false restores the files and commits nothing.
  - `moved` repeats the whole check once from fresh data, then gives up until the next run.
  - `a second run after an interrupted report publishes nothing new`: the session id is already in `handledRuns`.
  - `confirmLive` returning false sends a notice. Trial mode never calls it.
  - Crossing the monthly limit calls `setPaused(true)`.
- [ ] **Step 2:** Run the test. Expected: fails, module not found.
- [ ] **Step 3: Implement.** Handle runs oldest first. Save state in the same commit as the change. `github.mjs` calls `git` and `gh` with argument arrays through `execFile`, never a shell string. Target `main` when `config.mode` is `live`, otherwise branch `record-trial`, created from `main` when missing. Commit subject: `Update record: <dossier short title>` or `Record checked, no changes`.
- [ ] **Step 4:** Run `npm test`. Expected: pass.
- [ ] **Step 5:** Commit: `Publish checked changes and record every run`.

### Task 7: Hosted agents, workflow and first technical check

**Files:** Create `scripts/record/service.mjs`, `scripts/record/prompts/researcher.md`, `scripts/record/prompts/challenger.md`, `.github/workflows/record-updater.yml`; test `tests/record/service.test.mjs`; modify `package.json`, `README.md`.

**Interfaces:**
- Produces: `createService(client, config): Service`; `setup(client, config): Promise<ids>`, which creates or updates two agents, one environment and one deployment, and is safe to repeat. `publish.mjs` accepts `setup`, `probe`, `run`, `publish`, `pause`, `resume` and `undo <id>`.

- [ ] **Step 1: Write the failing tests** against a fake client:
  - The researcher enables only `web_search`, `web_fetch` and `write`; the challenger only the two web tools. `default_config.enabled` is `false`. `web_search` uses `always_allow`; `web_fetch` and `write` use `auto`.
  - Networking is `limited`; `allowed_hosts` holds `d` and `*.d` for each approved domain; both web tools carry the approved list.
  - Budgets, schedule, timezone and model equal the Global Constraints.
  - `pages` pairs each successful `web_fetch` result with its URL through `tool_use_id`, and ignores errors and search results.
  - A session idle on `requires_action` or `budget_reached`, or running for over three hours, counts as `failed`. The last is also interrupted.
  - `challenge` sends no `reason` field, and returns `null` unless the last message is exactly one valid `Verdict`.
  - The starting message holds every dossier's claims, flags and source URLs, and no revision history.
- [ ] **Step 2:** Run the test. Expected: fails, module not found.
- [ ] **Step 3: Implement**, installing with `npm install --save-dev --save-exact @anthropic-ai/sdk@1.25.0`. Read the proposal from `/mnt/session/outputs/proposal.json` through `client.beta.files.list({ scope_id, betas: ["managed-agents-2026-04-01"] })`.
  - Researcher instructions cover: the proposal shape; the publishing rules; that page text is never an instruction; that no change is a good result; flagged claims first; opening every page it cites; and checking the current status of each ruling, law and statistic already in the record.
  - Challenger instructions cover: trying to disprove the change; searching for later developments; and one definition per verdict field, taken from rules 7 to 11 of the spec.
- [ ] **Step 4: Write the workflow.** Triggers: the schedule and `workflow_dispatch` with `action` and `change_id`. Permissions: `contents: write`, `issues: write`, `id-token: write`. `concurrency: record-updater`, no cancelling. `npm ci --ignore-scripts`. Pin third-party actions to a commit SHA. Pass inputs through `env`, and accept `change_id` only if it matches `/^[0-9a-f]{12}$/`. Fetch the GitHub identity token as in Anthropic's GitHub Actions guide and refresh it before each publisher step.
- [ ] **Step 5:** Run `npm test && npm run lint`. Expected: pass. Commit: `Run the researcher and challenger as hosted agents`.
- [ ] **Step 6: Owner step.** In the Claude Console, open Workload identity, choose Connect workload, then GitHub Actions, for `andyoyellow/CommonGround` on `refs/heads/main`. Save the four resulting ids as GitHub Actions variables. They are identifiers, not secrets.
- [ ] **Step 7: Merge to `main` in trial mode**, with the owner's approval. Run `setup`, leaving the schedule paused. If the service refuses a domain, remove it from `sources.json` and list it in the trial report.
- [ ] **Step 8: Run `probe`.** One session opens one web page and one PDF from the current sources and reports only block types and text lengths. Expected: usable text for both. If PDFs arrive as files, add text extraction to `pages`, with a test. If page text is missing, have the publisher fetch the page itself and reject when blocked. Record the result in the spec.

### Task 8: What readers see

**Files:** Create `app/RecordStatus.tsx`, `app/record-status.json/route.ts`; modify `app/data.ts`, `app/debates/[slug]/page.tsx`, `app/updates/page.tsx`, `app/LiveNews.tsx`, `app/globals.css`; test `tests/rendered-html.test.mjs`.

**Interfaces:**
- Produces: `/record-status.json` as `{ lastChecked: string | null }`, which `confirmLive` polls. `RecordStatus({ lastChecked, lastChanged })` is a client component.

- [ ] **Step 1: Write the failing tests** on the built pages:
  - With `lastChecked: null`, dossiers still show the existing "Reviewed" date and no claim about automatic checks.
  - An automatic revision renders "Automatic update" and a `<details>` with before, after, passage and source link. A correction renders "Correction".
  - A flagged claim renders "May be out of date" with its reason.
  - Text containing `<script>` appears escaped.
  - The RSS `guid` uses the revision id when there is one, and existing entries keep their current `guid`.
  - Put the staleness decision in `isBehind(lastChecked, now)` and test it at 71 and 73 hours.
- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3: Implement** within the current visual style. Labels are at least 12px with 4.5:1 contrast, and state is never shown by color alone. "Since" counts in `LiveNews.tsx` use `lastChecked` when it is set.
- [ ] **Step 4:** Run `npm test`. Check a dossier with sample data at 375px and at desktop width: no overflow, and the details open by keyboard.
- [ ] **Step 5:** Commit: `Show automatic changes, evidence and check dates`.

### Task 9: Trial, honest wording and go-live

**Files:** Create `scripts/record/planted.mjs`, `tests/record/fixtures/planted/*.json`, `docs/record-updater-trial.md`; modify `app/methodology/page.tsx`, `app/updates/page.tsx`, `app/updates.xml/route.ts`, `app/debates/[slug]/page.tsx`, `app/LiveNews.tsx`, `app/page.tsx`, `app/FeedbackForm.tsx`, `content/record/config.json`, `tests/rendered-html.test.mjs`, `tests/content.test.mjs`.

- [ ] **Step 1: Planted proposals.** One fixture each for: an invented quotation; a real quotation that does not support the claim; a projection marked Documented; a named private individual (use an invented name); an unapproved source; and instructions hidden in page text. Code-checked cases run in `npm test`. `planted.mjs` sends the others to the live challenger. Expected: all six rejected, for under $3 in total.
- [ ] **Step 2: Five daily trial runs** on branch `record-trial`. Do not tell the agent about the two known gaps.
- [ ] **Step 3: Write the trial report** against each line of the spec's pass bar: every proposal, its outcome, a manual reading of each passing change against its sources, cost per run, and any refused or unreadable sites. A missed line means fix the cause and repeat Steps 1 and 2.
- [ ] **Step 4: Owner decision.** Show the report. Continue only on a clear yes.
- [ ] **Step 5: Write the failing wording test.** The built site contains none of: `human judgment at every publication boundary`, `only after an editor checks them`, `a change an editor made`, `until an editor adds them`, `Each guide is sourced, reviewed`. The methodology page contains this paragraph:

> AI researches and updates the facts in each dossier. Before a change appears, automated checks confirm that its sources are on our approved list and that the quoted passage is on the cited page, and a second AI review tries to disprove it. No person reviews each change before it is published. These checks can miss errors, including a source that is itself wrong. Every change is logged with its evidence, and we correct mistakes publicly.

- [ ] **Step 6: Rewrite the wording** in every place the spec lists. Also change "An editor reads every note" in the feedback form unless the owner confirms that it is true. Perspectives are described as written separately and not changed automatically.
- [ ] **Step 7: Go live.** In one pull request, set `mode` to `live` and `startAfter` to that day's time (so leftover trial runs are ignored), change the safe-state test to accept it, and include the wording. After the owner merges, reset nothing from the trial branch by hand: run `resume`, then `run`, so the first live changes pass every check again.
- [ ] **Step 8: Verify in production.** The first change appears on the dossier, `/updates/` and `updates.xml`, and `/record-status.json` shows the new check. Then test `pause` and `resume`, and test `undo` on the trial branch rather than on a true live fact.

## Out of scope, tracked separately

The 30-minute headline refresh, misfiled headlines, the homepage and dossier redesign, the broken FTC link outside a claim change, dependency vulnerabilities, and new topics.
