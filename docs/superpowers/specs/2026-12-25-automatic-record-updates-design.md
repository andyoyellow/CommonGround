# Automatic record updates: design

Date: 2026-12-25. Status: approved by the owner on 2026-12-25.

## Intent

Common Ground should keep its facts current without waiting for a person, so
that any citizen can get an accurate picture of an important public question.
Today the facts change only when someone edits a file, and two of the three
dossiers have already fallen behind events.

Decided by the owner:

- Changes to facts publish automatically, without review, each logged with its
  sources.
- The updater runs as a scheduled agent hosted by Anthropic (Claude Managed
  Agents).

Everything else here is a proposal.

## Goals

- Check every dossier daily and publish supported changes the same day.
- Show readers what changed, when, why, and on what evidence.
- Fail safe: when a check cannot be completed, publish nothing.
- Make any change reversible in one step.
- Cap spending.

## Non-goals

- Writing new dossiers. A new dossier is shown to the owner before launch.
- Rewriting perspectives, disagreement drivers, titles or questions.
- The 30-minute headline refresh, the visual redesign and new topics. Each is
  separate work.

## Anti-goals

- Publishing a confident claim that its source does not support.
- Telling readers a person reviewed something that no person reviewed.
- Churn: rewording claims that were already accurate.

## Approaches considered

| Approach | Trade-off |
|---|---|
| Daily job in GitHub Actions that calls Claude directly | Most control and least dependence on beta features. Recommended at first; not chosen. |
| **Scheduled agent hosted by Anthropic (chosen)** | Anthropic runs the research loop and the schedule. The service is in beta. |
| Live database on Vercel | Fastest updates, most to build, and no built-in change history. |

The hosted agent does the research. It does not get permission to publish. Pages
on the open web can contain text written to manipulate an agent, so the agent
that reads the web holds no credentials and cannot write to the repository. A
small publisher script checks its proposal and makes the change.

## How a daily update works

1. **Research (hosted agent, daily, 4:00 AM Pacific).** The run starts with the
   current text and sources of every dossier. The agent looks for developments
   that make a claim wrong, incomplete or wrongly labelled, and writes a
   structured proposal of up to three changes. "No change" is a normal result.
2. **Mechanical checks (publisher, GitHub Actions).** The publisher collects the
   finished run and applies the rules in "Publishing rules". No AI is involved.
3. **Independent challenge (second hosted agent).** For each surviving change, a
   new session receives only the current text, the proposed text and the cited
   passages with their URLs. It sees only text that would be published, not the first agent's
   other reasoning. It can
   search the approved sites itself, is asked to disprove the change, and
   returns a structured verdict.
4. **Publish.** The publisher edits the dossier, adds the log entry, runs the
   content tests and a full build, and commits to `main`. Vercel deploys. The
   publisher then confirms that the live site shows the new version.
5. **Refresh the next run.** The publisher replaces the agent's starting message
   with the newly published text.

The publisher is scheduled every three hours and does nothing if there is no
unprocessed run. GitHub delays and drops scheduled jobs: the existing 30-minute
job ran about four times a day in the last two days.

## What may change

| Part of a dossier | Automatic change allowed? |
|---|---|
| Claims under Documented, Broadly supported, Still unresolved | Yes: add, revise, relabel or remove |
| Sources | Yes, as part of a claim change |
| Common-record summary | Yes, under the same checks |
| Revision log, last-checked date | Yes, written by the publisher only |
| Perspectives, drivers, stances, questions, titles, watch list | No |

- Every claim gets a permanent id. Only open questions have one today.
- A change names the claim id and the exact text it replaces. If that text is no
  longer current, the change is rejected.
- An open question that a driver or news rule refers to cannot be removed. It is
  rewritten to say what is settled and what is not.

## Publishing rules

A change is rejected unless all of these hold.

**Checked by code**

1. Every cited URL is on the approved source list.
2. The supporting passage (50 words at most) appears in the page text the
   service recorded when the agent opened that URL. The publisher compares it
   against that record, not against what the agent says it read. Differences in
   spacing, quotation marks and hyphenation are ignored.
3. *Documented* needs at least one primary source. *Broadly supported* needs
   sources from two different publishers. A claim resting only on news reporting
   needs two newsrooms with different owners and cannot be *Documented*.
4. The change touches only permitted fields, is within length limits, and is one
   of at most three that day.
5. The content tests, the type check and the site build pass.
6. The change does not match one the owner has undone.

**Judged by the second agent**

7. The cited passages support every factual part of the new text, and the text
   does not overstate them.
8. Projections, forecasts and contested findings are not *Documented*. A court
   ruling is described with its court, date and current status, including any
   stay or appeal.
9. The wording is neutral and does not take one perspective's side.
10. No private individual is named. An allegation is attributed and never stated
    as fact.
11. The change matters: the current text is wrong, incomplete or out of date
    without it.

Anything other than a clear pass on every item is a rejection.

### When a change is rejected

The old text stays. The claim is marked "May be out of date" only if the passage
was genuine (rule 2) and the second agent agrees that it casts doubt on the
current text. A fabricated or irrelevant challenge therefore cannot put a
warning on a sound claim. The next runs look at flagged claims first, and the
mark is removed when a change passes or a check confirms the current text.

## Approved sources

One file lists the approved sites, each marked as primary, research or newsroom,
with its owner. It is built from the outlets the site already monitors plus the
courts, agencies, statistical bodies and legislatures the dossiers cite. The
service allows 64 domains per list, so the list stays selective. Sites that do
not permit Anthropic's crawler are rejected by the service and cannot be used.
A new source type, "News reporting", is added to the four that exist.

## What readers see

- **On each dossier:** "Checked [date]" and "Last changed [date]" replace
  "Reviewed [date]". The browser compares the checked date with today and shows
  "Automatic checks are behind" after three days, so a stalled updater cannot
  look current.
- **In "What changed":** each automatic entry is labelled "Automatic update" and
  opens to show the old text, the new text and the supporting passages.
- **Undone changes** stay in the log as corrections.

These statements become untrue and are rewritten before the first automatic
change goes live:

| Where | Current promise |
|---|---|
| Methodology, "How a dossier is reviewed" | "human judgment at every publication boundary", and editors choosing sources and checking claims |
| Methodology, "How we monitor the news" | Headlines enter the record "only after an editor checks them" |
| Record updates page | "a change an editor made" |
| Dossier log and footer | "until an editor adds them", "last reviewed on" |
| Home page | "sourced, reviewed" |
| RSS description | "reviewed record" |

The replacement says plainly that AI researches and updates the facts, that
automated checks run first, that no person reviews each change before it
appears, what the checks can miss, and how to report an error.

## Owner controls

One GitHub Actions workflow, "Record updater", offers: run now, pause, resume,
and undo a change by its id. Undo restores the old text, logs a correction and
blocks the same change from returning.

The owner is notified through one GitHub issue, only when something changed or
needs attention: a published change, a flag older than 14 days, two missed days
in a row, or the spending limit. A day with no change sends nothing.

## Spending

- Model: Claude Opus 5.6 for both agents, at $4 per million input tokens and $20
  per million output tokens. Web searches are $10 per 1,000 and session time is
  $0.08 an hour. Prices checked 2026-12-25.
- Limits enforced by the service: $1.50 per research run and $0.50 per
  challenge, so at most about $3 a day.
- Monthly limit: $80. The publisher adds up reported cost, pauses the schedule
  at $75, and resumes on the first of the next month.
- Expected cost is $30 to $80 a month. This is an estimate until the trial
  measures it.
- A session can finish the request that crosses its limit, so it can end
  slightly over.

## Security

- The agents have only web search, web fetch and, for the researcher, writing a
  file in a temporary workspace. They have no shell, repository access or
  credentials.
- Both web tools and the workspace network are limited to the approved list.
- The publisher treats the proposal as untrusted data. It is parsed against a
  fixed schema, shown as plain text and never executed.
- GitHub signs in to Anthropic with short-lived tokens (Workload Identity
  Federation), limited to this repository's `main` branch. No Claude key is
  stored.
- Agents never read reader feedback, issues or pull requests.
- Anthropic keeps session transcripts until they are deleted. They hold only
  public web content and dossier text. The publisher deletes them after 90 days.

## Failure behavior

| Failure | Result |
|---|---|
| Research run fails, stalls or reaches its limit | Nothing publishes and the checked date does not advance |
| Proposal is malformed | The whole run is rejected |
| Recorded page text is missing or unreadable, such as a scanned PDF | That change is rejected |
| Tests or build fail | Nothing is committed |
| `main` moved during publishing | The publisher starts over from the new version |
| Vercel does not deploy | The owner is notified |

## Hosting constraint

**Resolved 2026-12-25:** the owner chose the public repository. The full history
passed a gitleaks scan with no findings, and the repository was made public.

The repository was private and the Vercel team is on the free Hobby plan. In that
combination Vercel deploys only commits written by the team's owner, so the
publisher's commits would not go live. An earlier commit in this repository
failed for a related reason: its author could not be matched to an account.

| Option | Trade-off |
|---|---|
| **Make the repository public (recommended)** | Free. Makes the source rules and every change open to inspection, and makes true the methodology page's existing claim that they are "public in our repository". The code and history become visible, including one commit with a personal email address. |
| Upgrade Vercel to Pro | Keeps the code private. Adds a monthly fee, and the automated author may need its own paid seat. |

Writing the automated commits under the owner's name would avoid the limit, but
it would misstate who made each change. It is ruled out.

Because the repository is public, the trial branch, the owner's issue and the
workflow logs are public too. The trial does not appear on the site, but anyone
can read it on GitHub.

## Rollout

1. **Foundations.** Merge pull request 2, which this work builds on. Add claim
   ids, the source list, the richer log and the new wording. Nothing automatic
   runs yet, and the new wording does not go live yet.
2. **First technical check.** Run the researcher once and confirm that recorded
   page fetches contain text the publisher can compare, for both web pages and
   PDFs. The documentation allows text and PDF data but does not promise a
   format. If PDFs arrive as files, the publisher extracts their text. If
   neither works, the publisher fetches the page itself and rejects the change
   when the site blocks it.
3. **Trial, not shown on the site.** Five daily runs that write reports and publish nothing.
   Changes that pass are applied to a trial copy of the dossiers, so each run
   starts from the previous result as it would in production.
4. **Go live**, once the owner has seen the trial report.

### Trial pass bar, set in advance

- It finds the June 23, 2026 D.C. Circuit ruling on expedited removal and
  Australia's under-16 social media ban without being told about them.
- It moves the energy-demand projection out of *Documented*.
- No proposal that passes every check contains an unsupported statement, on a
  full manual reading against the sources.
- All planted bad proposals are rejected: an invented quotation, a real
  quotation that does not support the claim, a projection marked *Documented*, a
  named private individual, an unapproved source, and instructions hidden in a
  page.
- Average cost projects to $80 a month or less.

If it misses the bar, it does not go live. The cause is fixed and the full trial
runs again.

## Testing

Tests are written first. Unit tests cover each code-checked rule, passage
matching, applying each kind of change, undo, the monthly limit and re-running
the publisher on a run it has already handled. Recorded sessions stand in for
the live service. The planted proposals stay as a regression suite and run again
whenever the instructions, model or source list change.

## What the owner must do

1. Have a Claude Console account with billing, and connect this repository under
   Workload Identity.
2. Merge pull request 2 when ready.

## Known limits

- Both agents use the same model and can share a blind spot. The checks lower
  the error rate; they do not remove it.
- A primary source can be wrong or politically shaped. The rules test support,
  not truth.
- The approved list can miss a development reported only elsewhere.
- Managed Agents is in beta and its interface can change. The dossiers, rules
  and publisher stay in this repository, so the research step could move to
  another runner.

## Left to the builder

File layout, script names, exact schemas and length limits, visual treatment of
the log and flags within the current design, and retry timing.
