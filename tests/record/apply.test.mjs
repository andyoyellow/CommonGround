import assert from "node:assert/strict";
import test from "node:test";
import { applyChange, changeId, flagClaim, undoChange } from "../../scripts/record/apply.mjs";
import { assertDossier } from "../helpers/dossier-checks.mjs";
import * as f from "../helpers/record-fixtures.mjs";

const stamp = { date: "2026-12-26", id: "aaaaaaaaaaaa" };
const apply = (change, dossier = f.dossier(), at = stamp) => {
  const untouched = JSON.stringify(dossier);
  const result = applyChange(dossier, change, at);
  assert.equal(JSON.stringify(dossier), untouched, "the input must not change");
  assertDossier(result);
  return result;
};
const claims = (d) => ({ documented: d.documented, consensus: d.consensus, uncertainties: d.uncertainties, sources: d.sources, commonGround: d.commonGround });

test("revise replaces the wording and sources, and logs the change", () => {
  const change = f.change();
  const result = apply(change);
  const claim = result.documented[0];
  assert.equal(claim.id, "policy-status");
  assert.equal(claim.text, change.after.text);
  const added = result.sources.find(({ url }) => url === f.COURT);
  assert.match(added.id, /^test-/);
  assert.equal(added.publisher, "U.S. Court of Appeals");
  assert.deepEqual(claim.sources, [added.id]);

  const [revision, ...older] = result.revisions;
  assert.deepEqual(older, f.dossier().revisions);
  assert.equal(revision.by, "automatic");
  assert.equal(revision.id, stamp.id);
  assert.equal(revision.date, stamp.date);
  assert.equal(revision.summary, change.reason);
  assert.deepEqual(revision.tiers, ["Documented"]);
  assert.deepEqual(revision.changes[0].before, change.before);
  assert.deepEqual(revision.changes[0].after, change.after);
  assert.deepEqual(revision.changes[0].evidence, [{ sourceId: added.id, publisher: "U.S. Court of Appeals", url: f.COURT, passage: f.PASSAGE }]);
});

test("relabel moves the claim and keeps its id", () => {
  const before = f.current(f.dossier(), "policy-status");
  const result = apply(f.change({ action: "relabel", after: { ...before, tier: "Still unresolved" }, evidence: [f.cite(f.CRS)] }));
  assert.ok(!result.documented.some(({ id }) => id === "policy-status"));
  assert.equal(result.uncertainties.at(-1).id, "policy-status");
  assert.deepEqual(result.revisions[0].tiers, ["Documented", "Still unresolved"]);
});

test("add makes an id from the title and avoids a clash", () => {
  const first = apply(f.addChange("Documented", [f.cite(f.COURT)]));
  assert.equal(first.documented.at(-1).id, "a-new-claim");
  assert.equal(first.revisions[0].changes[0].claimId, "a-new-claim");
  const second = apply(f.addChange("Documented", [f.cite(f.COURT)]), first, { ...stamp, id: "bbbbbbbbbbbb" });
  assert.equal(second.documented.at(-1).id, "a-new-claim-2");
  assert.equal(second.sources.filter(({ url }) => url === f.COURT).length, 1, "a listed page reuses its source");
  const symbols = apply(f.addChange("Documented", [f.cite(f.COURT)], { after: { title: "¿?", text: "T.", tier: "Documented" } }));
  assert.equal(symbols.documented.at(-1).id, "claim");
});

test("remove drops the claim and any source nothing cites", () => {
  const dossier = f.dossier();
  const added = apply(f.addChange("Documented", [f.cite(f.COURT)]), dossier);
  const id = "a-new-claim";
  const removed = apply(f.change({ action: "remove", claimId: id, before: f.current(added, id), after: null }), added);
  assert.deepEqual(claims(removed), claims(dossier));
});

test("the common record keeps the sources it was checked against", () => {
  const before = f.current(f.dossier(), "common-ground");
  const result = apply(f.change({ claimId: "common-ground", before, after: { ...before, text: "The policy is in effect." } }));
  assert.equal(result.commonGround, "The policy is in effect.");
  assert.deepEqual(result.revisions[0].tiers, []);
  assert.ok(result.sources.some(({ url }) => url === f.COURT));
});

test("flags are set, then cleared by a change or a confirmation", () => {
  const flag = { since: "2026-12-26", reason: "A newer ruling may change this." };
  for (const claimId of ["policy-status", "common-ground"]) {
    const flagged = flagClaim(f.dossier(), claimId, flag);
    assert.deepEqual(claimId === "common-ground" ? flagged.commonGroundFlag : flagged.documented[0].flag, flag);
    const again = flagClaim(flagged, claimId, { ...flag, since: "2026-12-30" });
    assert.deepEqual(again, flagged, "an open flag keeps its first date");
    const before = f.current(f.dossier(), claimId);
    const confirmed = apply(f.change({ action: "confirm", claimId, before, after: null }), flagged);
    assert.deepEqual(confirmed, f.dossier());
  }
  const flagged = flagClaim(f.dossier(), "policy-status", flag);
  assert.equal(apply(f.change(), flagged).documented[0].flag, undefined);
});

test("undo restores every kind of change", () => {
  const before = f.current(f.dossier(), "policy-status");
  const summary = f.current(f.dossier(), "common-ground");
  const cases = [
    f.change(),
    f.change({ action: "relabel", after: { ...before, tier: "Still unresolved" }, evidence: [f.cite(f.CRS)] }),
    f.change({ action: "remove", after: null }),
    f.addChange("Documented", [f.cite(f.COURT)]),
    f.change({ claimId: "common-ground", before: summary, after: { ...summary, text: "Changed." } }),
    f.change({ claimId: "costs", before: f.current(f.dossier(), "costs"), after: { title: "T.", text: "X.", tier: "Broadly supported" }, evidence: [f.cite(f.CRS), f.cite(f.COURT)] }),
  ];
  for (const change of cases) {
    const { dossier, state } = undoChange(apply(change), f.state(), stamp.id, "2026-12-27");
    assert.deepEqual(claims(dossier), claims(f.dossier()), change.action);
    assertDossier(dossier);
    assert.equal(dossier.revisions[0].by, "correction");
    assert.match(dossier.revisions[0].summary, new RegExp(stamp.id));
    assert.equal(dossier.revisions[1].id, stamp.id, "the undone entry stays in the log");
    assert.equal(state.undone.length, 1);
    assert.equal(state.undone[0].slug, "test-topic");
    assert.equal(state.undone[0].text, change.after?.text ?? "");
    assert.deepEqual(state.undone[0].urls, change.evidence.map(({ url }) => url));
  }
});

test("undo brings back a source the change had dropped", () => {
  const dossier = f.dossier();
  dossier.sources.push({ id: "test-old", title: "Old", publisher: "Old", url: "https://www.congress.gov/old", type: "Government analysis", published: "2020" });
  dossier.documented[0].sources = ["test-old"];
  const changed = apply(f.change(), dossier);
  assert.ok(!changed.sources.some(({ id }) => id === "test-old"));
  const undone = undoChange(changed, f.state(), stamp.id, "2026-12-27").dossier;
  assert.ok(undone.sources.some(({ id }) => id === "test-old"));
  assertDossier(undone);
});

test("undo is refused when the claim changed again later", () => {
  const first = apply(f.change());
  const next = f.change({ before: f.current(first, "policy-status"), after: { ...f.change().after, text: "Newer." }, evidence: [f.cite(f.CRS)] });
  const second = apply(next, first, { date: "2026-12-27", id: "bbbbbbbbbbbb" });
  assert.throws(() => undoChange(second, f.state(), stamp.id, "2026-12-28"), /changed again/);
  const edited = structuredClone(first);
  edited.documented[0].text = "Owner edit.";
  assert.throws(() => undoChange(edited, f.state(), stamp.id, "2026-12-28"), /changed again/);
  const undone = undoChange(first, f.state(), stamp.id, "2026-12-27").dossier;
  assert.throws(() => undoChange(undone, f.state(), stamp.id, "2026-12-28"), /changed again/);
  assert.throws(() => undoChange(first, f.state(), "cccccccccccc", "2026-12-28"), /no automatic change/);
});

test("undo keeps the log in date order", () => {
  const { dossier } = undoChange(apply(f.change(), f.dossier(), { date: "2026-12-28", id: stamp.id }), f.state(), stamp.id, "2026-12-27");
  assertDossier(dossier);
});

test("change ids are stable, distinct and short", () => {
  assert.equal(changeId("session_1", 0), changeId("session_1", 0));
  assert.notEqual(changeId("session_1", 0), changeId("session_1", 1));
  assert.match(changeId("session_1", 0), /^[0-9a-f]{12}$/);
});
