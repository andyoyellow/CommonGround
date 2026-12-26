import assert from "node:assert/strict";
import test from "node:test";
import { applyChange, undoChange } from "../../scripts/record/apply.mjs";
import * as f from "../helpers/record-fixtures.mjs";
import { loadReaderView, render } from "../helpers/render.mjs";

const { isBehind, checkedDay, revisionGuid, RecordStatus, RevisionBody, ClaimFlag } = await loadReaderView();
const ID = "aaaaaaaaaaaa";
const published = applyChange(f.dossier(), f.change(), { date: "2026-12-26", id: ID });

test("checks count as behind after three days", () => {
  const checked = "2026-12-26T12:00:00Z";
  const after = (hours) => Date.parse(checked) + hours * 3_600_000;
  assert.equal(isBehind(checked, after(71)), false);
  assert.equal(isBehind(checked, after(73)), true);
  assert.equal(isBehind(null, after(73)), false, "never started is not behind");
});

test("a check is dated in Pacific time", () => {
  assert.equal(checkedDay("2026-12-27T05:00:00Z"), "December 26, 2026");
});

test("the status shows a review date until automatic checks have run", () => {
  const props = { lastReviewed: "November 4, 2026", lastChanged: "2026-12-20" };
  const before = render(RecordStatus, { ...props, lastChecked: null });
  assert.match(before, /Reviewed November 4, 2026/);
  assert.doesNotMatch(before, /Checked|Automatic/);
  const after = render(RecordStatus, { ...props, lastChecked: "2026-12-26T12:30:00Z" });
  assert.match(after, /Checked .*December 26, 2026/);
  assert.match(after, /Last changed .*December 20, 2026/);
  assert.doesNotMatch(after, /Reviewed/);
});

test("an automatic change shows its label, both texts, the passage and its source", () => {
  const html = render(RevisionBody, { revision: published.revisions[0] });
  const change = f.change();
  for (const part of ["Automatic update", "<details", change.before.text, change.after.text, f.PASSAGE, `href="${change.evidence[0].url}"`]) assert.ok(html.includes(part), part);
});

test("an undone change is logged as a correction", () => {
  const { dossier } = undoChange(published, f.state(), ID, "2026-12-27");
  const html = render(RevisionBody, { revision: dossier.revisions[0] });
  assert.match(html, /Correction/);
  assert.doesNotMatch(html, /Automatic update</);
  assert.ok(html.includes(f.change().before.text));
});

test("added and removed claims say so", () => {
  const revision = (before, after) => ({ ...published.revisions[0], changes: [{ ...published.revisions[0].changes[0], before, after }] });
  const claim = { title: "T", text: "Body", tier: "Documented" };
  assert.match(render(RevisionBody, { revision: revision(null, claim) }), /New claim/);
  assert.match(render(RevisionBody, { revision: revision(claim, null) }), /Removed from the record/);
});

test("a hand-written entry keeps its plain form", () => {
  const html = render(RevisionBody, { revision: f.dossier().revisions[0] });
  assert.match(html, /First published\./);
  assert.doesNotMatch(html, /<details|Automatic|Correction/);
});

test("a doubtful claim says so in words, with the reason", () => {
  const html = render(ClaimFlag, { flag: { since: "2026-12-26", reason: "A newer source conflicts." } });
  assert.match(html, /May be out of date/);
  assert.match(html, /A newer source conflicts\./);
  assert.match(html, /December 26, 2026/);
  assert.equal(render(ClaimFlag, { flag: undefined }), "");
});

test("published text is always escaped", () => {
  const revision = structuredClone(published.revisions[0]);
  revision.summary = revision.changes[0].after.text = revision.changes[0].evidence[0].passage = "<script>alert(1)</script>";
  const html = render(RevisionBody, { revision });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("feed ids use the change id, and older entries keep theirs", () => {
  assert.equal(revisionGuid("x", { date: "2026-12-26", summary: "s", id: ID }), `x:${ID}`);
  const summary = "First published with a long description that goes on.";
  assert.equal(revisionGuid("x", { date: "2026-08-15", summary }), `x:2026-08-15:${summary.slice(0, 40)}`);
});
