import assert from "node:assert/strict";
import test from "node:test";
import { normalize, passageFound, wordCount } from "../../scripts/record/passages.mjs";

const page = "The court’s order took effect on July\u00a017,\n2026. Expe\u00addited removal may be ex-\npanded nationwide.";

test("finds a genuine passage despite typography and line breaks", () => {
  assert.ok(passageFound("The court's order took effect on July 17, 2026.", page));
  assert.ok(passageFound("Expedited removal may be expanded nationwide.", page));
  assert.ok(passageFound("from 2024-2025 onward", "from 2024–\n2025 onward"));
});

test("rejects altered, stitched and empty passages", () => {
  assert.ok(!passageFound("The court's order took effect on July 18, 2026.", page));
  assert.ok(!passageFound("order took effect ... expanded nationwide", page));
  assert.ok(!passageFound("", page));
  assert.ok(!passageFound("  \n", page));
});

test("does not match inside a larger word or number", () => {
  assert.ok(!passageFound("legal entry is common", "Most illegal entry is common."));
  assert.ok(!passageFound("citizens may be detained", "Only non-citizens may be detained."));
  assert.ok(!passageFound("5% of demand", "It was 1.5% of demand."));
  assert.ok(!passageFound("demand rose by 15", "demand rose by 15.5 percent"));
  assert.ok(passageFound("legal entry is common", "Most illegal entry is rare. But legal entry is common."));
});

test("keeps spaces and signs that change a number", () => {
  assert.ok(!passageFound("in 1520 cases", "in 15 20 cases"));
  assert.ok(!passageFound("changed by 5 percent", "changed by -5 percent"));
});

test("normalizes and counts words", () => {
  assert.equal(normalize("  “Smart”\u00a0—  QUOTES\n"), "\"smart\" - quotes");
  assert.equal(wordCount(" one  two\nthree "), 3);
  assert.equal(wordCount(""), 0);
});

test("a passage beside an unspaced em dash still matches", () => {
  assert.ok(passageFound("the court allowed the policy", "After a delay\u2014the court allowed the policy\u2014a reversal."));
  assert.ok(passageFound("the delay\u2014the court allowed", "After the delay \u2014 the court allowed it."));
  assert.ok(!passageFound("citizens may be detained", "Only non\u2010citizens may be detained."));
  assert.ok(!passageFound("in 20242025", "in 2024\u20132025"));
});
