import assert from "node:assert/strict";

export const SOURCE_TYPES = new Set(["Primary source", "Government analysis", "Expert consensus", "Independent research", "News reporting"]);
export const TIERS = new Set(["Documented", "Broadly supported", "Still unresolved"]);

/** Every citation resolves, every source is cited, and sources are well formed. */
export function assertCitations(data) {
  const ids = new Set(data.sources.map((s) => s.id));
  assert.equal(ids.size, data.sources.length, `${data.slug}: duplicate source ids`);
  const cited = [...data.documented, ...data.consensus, ...data.uncertainties, ...data.perspectives].flatMap((item) => item.sources);
  for (const id of data.commonGroundSources ?? []) assert.ok(ids.has(id), `${data.slug}: unknown summary source "${id}"`);
  for (const id of cited) assert.ok(ids.has(id), `${data.slug}: cites unknown source "${id}"`);
  for (const id of ids) assert.ok(cited.includes(id) || data.commonGroundSources?.includes(id), `${data.slug}: source "${id}" is never cited`);
  for (const source of data.sources) {
    assert.ok(SOURCE_TYPES.has(source.type), `${data.slug}/${source.id}: unknown type "${source.type}"`);
    assert.match(source.url, /^https:\/\//, `${data.slug}/${source.id}: url must be https`);
  }
}

export function assertClaimIds(data) {
  const claims = [...data.documented, ...data.consensus, ...data.uncertainties];
  for (const claim of claims) assert.match(claim.id ?? "", /^[a-z0-9-]+$/, `${data.slug}: "${claim.title}" needs an id`);
  const ids = claims.map((claim) => claim.id);
  assert.equal(new Set(ids).size, ids.length, `${data.slug}: duplicate claim ids`);
  assert.ok(!ids.includes("common-ground"), `${data.slug}: "common-ground" is reserved for the summary`);
}

export function assertRevisions(data) {
  assert.ok(data.revisions.length > 0, `${data.slug}: needs a revision log`);
  const dates = data.revisions.map((r) => r.date);
  for (const date of dates) assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(dates, [...dates].sort().reverse(), `${data.slug}: revisions must be newest first`);
  for (const r of data.revisions) for (const tier of r.tiers) assert.ok(TIERS.has(tier), `${data.slug}: unknown tier "${tier}"`);
}

export function assertDossier(data) {
  assertCitations(data);
  assertClaimIds(data);
  assertRevisions(data);
}
