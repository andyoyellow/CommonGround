import assert from "node:assert/strict";
import test from "node:test";
import { checkChange, parseProposal, rejectConflicts } from "../../scripts/record/rules.mjs";
import * as f from "../helpers/record-fixtures.mjs";

const check = (change, { dossier = f.dossier(), state = f.state(), pages = f.pages() } = {}) =>
  checkChange(change, { dossier, sources: f.sources, pages, state, newsQuestions: ["news-linked"] });
const rejects = (change, pattern, context) => {
  const result = check(change, context);
  assert.equal(result.ok, false, `expected a rejection matching ${pattern}`);
  assert.match(result.reasons.join("\n"), pattern);
  return result;
};
const passes = (change, context) => assert.deepEqual(check(change, context), { ok: true, passageGenuine: true, reasons: [] });
const proposal = (changes, extra = {}) => JSON.stringify({ version: 1, checked: ["test-topic"], changes, ...extra });
const parse = (json) => parseProposal(json, ["test-topic"]);

test("parses a valid proposal, with or without changes", () => {
  assert.equal(parse(proposal([f.change()])).changes.length, 1);
  assert.deepEqual(parse(proposal([])).changes, []);
});

test("rejects malformed proposals", () => {
  assert.throws(() => parse("not json"), /JSON/);
  assert.throws(() => parse(proposal([], { extra: 1 })), /unknown key/);
  assert.throws(() => parse(proposal([f.change({ note: "x" })])), /unknown key/);
  assert.throws(() => parse(proposal([1, 2, 3, 4].map(() => f.change()))), /at most 3/);
  assert.throws(() => parse(proposal([], { checked: [] })), /test-topic/);
  assert.throws(() => parse(proposal([], { version: 2 })), /version/);
  assert.throws(() => parse(proposal([f.change({ slug: "other" })])), /slug/);
  assert.throws(() => parse(proposal([f.change({ action: "publish" })])), /action/);
  assert.throws(() => parse(proposal([f.change({ evidence: [] })])), /evidence/);
  assert.throws(() => parse(proposal([f.change({ evidence: "x" })])), /evidence/);
  assert.throws(() => parse("null"), /object/);
});

test("rejects over-length and non-plain text", () => {
  const after = (extra) => f.change({ after: { ...f.change().after, ...extra } });
  assert.throws(() => parse(proposal([after({ title: "x".repeat(121) })])), /title/);
  assert.throws(() => parse(proposal([after({ text: "x".repeat(601) })])), /text/);
  assert.throws(() => parse(proposal([f.change({ reason: "x".repeat(301) })])), /reason/);
  assert.throws(() => parse(proposal([after({ text: "See https://example.com" })])), /plain text/);
  assert.throws(() => parse(proposal([after({ text: "<b>Bold</b>" })])), /plain text/);
  assert.throws(() => parse(proposal([after({ title: "" })])), /title/);
});

test("each action needs the right before and after", () => {
  assert.throws(() => parse(proposal([f.change({ action: "add" })])), /add/);
  assert.throws(() => parse(proposal([f.change({ action: "remove" })])), /remove/);
  assert.throws(() => parse(proposal([f.change({ claimId: null })])), /claimId/);
  assert.throws(() => parse(proposal([f.change({ after: null })])), /revise/);
});

test("accepts a well-supported change", () => passes(f.change()));

test("rejects unapproved, lookalike and unsafe URLs", () => {
  for (const url of ["https://example.com/a", "https://congress.gov.evil.com/a", "http://www.uscourts.gov/opinions/ruling", "https://user:pw@www.uscourts.gov/a", "https://www.uscourts.gov:8443/a", "nonsense"]) {
    const pages = f.pages().set(url, `x ${f.PASSAGE} x`);
    rejects(f.change({ evidence: [{ ...f.cite(f.COURT), url }] }), /approved|https/, { pages });
  }
});

test("rejects passages the agent did not really read", () => {
  const pages = f.pages();
  pages.delete(f.COURT);
  assert.equal(rejects(f.change(), /not opened/, { pages }).passageGenuine, false);
  const invented = f.cite(f.COURT, "the court of appeals struck down the policy in a unanimous ruling");
  assert.equal(rejects(f.change({ evidence: [invented] }), /passage/).passageGenuine, false);
});

test("rejects passages that are too short or too long", () => {
  const long = Array.from({ length: 51 }, (_, i) => `word${i}`).join(" ");
  const pages = f.pages().set(f.COURT, `${long}. one two three four five six seven end`);
  rejects(f.change({ evidence: [f.cite(f.COURT, "one two three four five six seven")] }), /8 to 50 words/, { pages });
  rejects(f.change({ evidence: [f.cite(f.COURT, long)] }), /8 to 50 words/, { pages });
});

test("an owner edit made after research wins", () => {
  const dossier = f.dossier();
  dossier.documented[0].text = "The owner rewrote this.";
  rejects(f.change(), /current text/, { dossier });
});

test("rejects unknown claims", () => rejects(f.change({ claimId: "nope" }), /no claim/));

test("Documented needs a primary source", () => {
  rejects(f.addChange("Documented", [f.cite(f.PEW)]), /primary source/);
  rejects(f.addChange("Documented", [f.cite(f.AP), f.cite(f.NPR)]), /primary source/);
  passes(f.addChange("Documented", [f.cite(f.CRS)]));
});

test("Broadly supported needs two different publishers", () => {
  const mirror = { ...f.cite(f.COURT), url: "https://www.everycrsreport.com/R1" };
  const pages = f.pages().set(mirror.url, `x ${f.PASSAGE} x`);
  rejects(f.addChange("Broadly supported", [f.cite(f.CRS), mirror]), /two different/, { pages });
  passes(f.addChange("Broadly supported", [f.cite(f.CRS), f.cite(f.PEW)]));
});

test("news-only claims need two newsrooms with different owners", () => {
  rejects(f.addChange("Still unresolved", [f.cite(f.AP)]), /two newsrooms/);
  rejects(f.addChange("Still unresolved", [f.cite(f.DISPATCH), f.cite(f.SCOTUSBLOG)]), /two newsrooms/);
  passes(f.addChange("Still unresolved", [f.cite(f.AP), f.cite(f.NPR)]));
  const remove = f.change({ action: "remove", after: null, evidence: [f.cite(f.AP)] });
  rejects(remove, /two newsrooms/);
});

test("an open question may rest on one primary or research source", () => {
  passes(f.addChange("Still unresolved", [f.cite(f.PEW)]));
});

test("a source is described as what it is", () => {
  const evidence = f.cite(f.AP);
  evidence.source.type = "Primary source";
  rejects(f.addChange("Still unresolved", [evidence, f.cite(f.NPR)]), /type/);
  rejects(f.change({ evidence: [{ ...f.cite(f.CRS), sourceId: "missing" }] }), /unknown source/);
  rejects(f.change({ evidence: [{ ...f.cite(f.CRS), sourceId: "test-pew" }] }), /different page/);
});

test("relabel moves a claim without rewording it", () => {
  const before = f.current(f.dossier(), "policy-status");
  const evidence = [f.cite(f.CRS)];
  passes(f.change({ action: "relabel", after: { ...before, tier: "Still unresolved" }, evidence }));
  rejects(f.change({ action: "relabel", after: { ...before, text: "New words.", tier: "Still unresolved" }, evidence }), /relabel/);
  rejects(f.change({ action: "relabel", after: before, evidence }), /relabel/);
  rejects(f.change({ after: { ...f.change().after, tier: "Still unresolved" } }), /revise/);
  rejects(f.change({ after: before }), /revise/);
});

test("confirm is only for flagged claims", () => {
  const confirm = f.change({ action: "confirm", after: null });
  rejects(confirm, /flag/);
  const dossier = f.dossier();
  dossier.documented[0].flag = { since: "2026-12-01", reason: "r" };
  passes(confirm, { dossier });
});

test("open questions other sections use cannot be removed or relabelled", () => {
  for (const claimId of ["net-effect", "news-linked"]) {
    const before = f.current(f.dossier(), claimId);
    rejects(f.change({ action: "remove", claimId, before, after: null }), /refer/);
    rejects(f.change({ action: "relabel", claimId, before, after: { ...before, tier: "Documented" } }), /refer/);
  }
  passes(f.change({ action: "remove", claimId: "free-question", before: f.current(f.dossier(), "free-question"), after: null }));
});

test("the last claim in a tier stays", () => {
  const dossier = f.dossier();
  dossier.documented.pop();
  rejects(f.change({ action: "remove", after: null }), /last claim/, { dossier });
});

test("the common record can be revised but has no tier", () => {
  const before = f.current(f.dossier(), "common-ground");
  const revise = (after) => f.change({ claimId: "common-ground", before, after: { ...before, text: "The policy is in effect.", ...after } });
  passes(revise({}));
  rejects(revise({ tier: "Documented" }), /tier/);
  rejects(revise({ title: "Renamed" }), /title/);
  rejects(f.change({ action: "remove", claimId: "common-ground", before, after: null }), /common record/);
});

test("an undone change does not come back", () => {
  const state = f.state();
  state.undone.push({ slug: "test-topic", claimId: "policy-status", action: "revise", text: "Other words.", urls: [f.COURT] });
  rejects(f.change(), /undone/, { state });
  rejects(f.addChange("Documented", [f.cite(f.COURT)]), /undone/, { state });
  state.undone[0] = { ...state.undone[0], text: f.change().after.text.toUpperCase(), urls: [f.PEW] };
  rejects(f.change(), /undone/, { state });
  state.undone[0] = { ...state.undone[0], claimId: "costs" };
  passes(f.change(), { state });
});

test("a genuine passage is reported even when another rule fails", () => {
  assert.equal(rejects(f.addChange("Documented", [f.cite(f.PEW)]), /primary/).passageGenuine, true);
});

test("two changes to one claim are both rejected", () => {
  const other = f.change({ claimId: "costs" });
  assert.deepEqual([...rejectConflicts([f.change(), other, f.change()])], [0, 2]);
});

test("a new claim cannot repeat one that is already there", () => {
  const add = (after) => f.addChange("Documented", [f.cite(f.COURT)], { after: { title: "A new claim.", text: "The policy took effect.", tier: "Documented", ...after } });
  rejects(add({ title: "The policy is  BLOCKED." }), /already/);
  rejects(add({ text: f.dossier().consensus[0].text }), /already/);
  passes(add({}));
});

test("two versions of one new claim are both rejected", () => {
  const add = (after) => f.addChange("Documented", [f.cite(f.COURT)], { after: { title: "One.", text: "Text one.", tier: "Documented", ...after } });
  assert.deepEqual([...rejectConflicts([add({}), add({ title: "Two." })])], [0, 1]);
  assert.deepEqual([...rejectConflicts([add({}), add({ title: "Two.", text: "Text two." })])], []);
});
