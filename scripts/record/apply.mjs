// Edits dossiers: applies a checked change, flags a doubtful claim, undoes a
// published change. Every function returns new objects and leaves its input alone.
import { createHash } from "node:crypto";
import { COMMON_GROUND, currentClaim, findClaim, sameClaim, TIER_KEYS } from "./claims.mjs";
import { pageAddress } from "./rules.mjs";

/** Stable id for the nth change of a run, so handling a run twice gives the same id. */
export function changeId(sessionId, index) {
  return createHash("sha256").update(`${sessionId}#${index}`).digest("hex").slice(0, 12);
}

const slugify = (text) => text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").slice(0, 6).join("-");

function freeId(base, taken) {
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** Turns cited evidence into source ids, adding sources the dossier doesn't list yet. */
function resolveSources(dossier, evidence) {
  const prefix = dossier.sources[0]?.id.split("-")[0] ?? "source";
  return evidence.map(({ sourceId, source, url, passage }) => {
    let entry = dossier.sources.find((item) => item.id === sourceId || pageAddress(item.url) === pageAddress(url));
    if (!entry) {
      const { title, publisher, type, published } = source;
      const id = freeId(`${prefix}-${slugify(publisher) || "source"}`, dossier.sources.map((item) => item.id));
      entry = { id, title, publisher, url, type, published };
      dossier.sources.push(entry);
    }
    return { sourceId: entry.id, publisher: entry.publisher, url, passage };
  });
}

function dropUnusedSources(dossier) {
  const cited = new Set([
    ...(dossier.commonGroundSources ?? []),
    ...[...Object.values(TIER_KEYS).flatMap((key) => dossier[key]), ...dossier.perspectives].flatMap(({ sources }) => sources),
  ]);
  dossier.sources = dossier.sources.filter(({ id }) => cited.has(id));
}

/** The log is newest first; a clock that runs behind must not break that. */
const logDate = (dossier, date) => [date, dossier.revisions[0]?.date ?? ""].sort().at(-1);
const tiersOf = (...claims) => [...new Set(claims.map((claim) => claim?.tier).filter(Boolean))];

export function applyChange(input, change, { date, id }) {
  const dossier = structuredClone(input);
  const { action, before, after } = change;

  if (action === "confirm") {
    if (change.claimId === COMMON_GROUND) delete dossier.commonGroundFlag;
    else delete findClaim(dossier, change.claimId).item.flag;
    return dossier;
  }

  const found = change.claimId && change.claimId !== COMMON_GROUND ? findClaim(dossier, change.claimId) : null;
  const citedBefore = found?.item.sources ?? dossier.commonGroundSources ?? [];
  const undo = {
    index: found?.index ?? null,
    claimSources: change.claimId === COMMON_GROUND ? dossier.commonGroundSources ?? null : found?.item.sources ?? null,
    sources: structuredClone(input.sources.filter((source) => citedBefore.includes(source.id))),
  };
  const evidence = resolveSources(dossier, change.evidence);
  const sources = [...new Set(evidence.map(({ sourceId }) => sourceId))];
  let claimId = change.claimId;

  if (claimId === COMMON_GROUND) {
    dossier.commonGround = after.text;
    dossier.commonGroundSources = sources;
    delete dossier.commonGroundFlag;
  } else if (action === "add") {
    const taken = [COMMON_GROUND, ...Object.values(TIER_KEYS).flatMap((key) => dossier[key].map((item) => item.id))];
    claimId = freeId(slugify(after.title) || "claim", taken);
    dossier[TIER_KEYS[after.tier]].push({ id: claimId, title: after.title, text: after.text, sources });
  } else {
    const claim = { id: claimId, title: after?.title, text: after?.text, sources };
    if (action === "revise") dossier[found.key][found.index] = claim;
    else dossier[found.key].splice(found.index, 1);
    if (action === "relabel") dossier[TIER_KEYS[after.tier]].push(claim);
  }

  dropUnusedSources(dossier);
  dossier.revisions.unshift({
    date: logDate(input, date),
    tiers: tiersOf(before, after),
    summary: change.reason,
    id,
    by: "automatic",
    changes: [{ claimId, action, before, after, evidence, undo }],
  });
  return dossier;
}

/** Marks a claim "May be out of date". An open flag keeps its first date. */
export function flagClaim(input, claimId, flag) {
  const dossier = structuredClone(input);
  if (claimId === COMMON_GROUND) dossier.commonGroundFlag ??= flag;
  else {
    const found = findClaim(dossier, claimId);
    if (found) found.item.flag ??= flag;
  }
  return dossier;
}

/** Restores what a published change replaced and stops the same change returning. */
export function undoChange(inputDossier, inputState, revisionId, date) {
  const position = inputDossier.revisions.findIndex(({ id, by }) => id === revisionId && by === "automatic");
  if (position === -1) throw new Error(`${inputDossier.slug} has no automatic change with id ${revisionId}`);
  const [change] = inputDossier.revisions[position].changes;
  const { claimId, action, before, after, undo } = change;
  const changedLater = inputDossier.revisions.slice(0, position).some(({ changes }) => changes?.some((later) => later.claimId === claimId));
  if (changedLater || !sameClaim(currentClaim(inputDossier, claimId), after)) {
    throw new Error(`"${claimId}" has changed again since ${revisionId}, so it can't be undone automatically. Edit the dossier instead.`);
  }

  const dossier = structuredClone(inputDossier);
  for (const source of undo.sources) {
    const existing = dossier.sources.find(({ id }) => id === source.id);
    if (existing && existing.url !== source.url) throw new Error(`source id "${source.id}" now names a different page`);
    if (!existing) dossier.sources.push(structuredClone(source));
  }

  if (claimId === COMMON_GROUND) {
    dossier.commonGround = before.text;
    if (undo.claimSources) dossier.commonGroundSources = undo.claimSources;
    else delete dossier.commonGroundSources;
    delete dossier.commonGroundFlag;
  } else {
    const found = findClaim(dossier, claimId);
    if (found) {
      if (action === "add" && dossier[found.key].length === 1) throw new Error(`"${claimId}" is the last claim in its tier`);
      dossier[found.key].splice(found.index, 1);
    }
    if (before) dossier[TIER_KEYS[before.tier]].splice(undo.index, 0, { id: claimId, title: before.title, text: before.text, sources: [...undo.claimSources] });
  }

  dropUnusedSources(dossier);
  dossier.revisions.unshift({
    date: logDate(inputDossier, date),
    tiers: tiersOf(after, before),
    summary: `Correction: undid automatic change ${revisionId} and restored the earlier text.`,
    by: "correction",
    changes: [{ claimId, action: "undo", before: after, after: before, evidence: [] }],
  });

  const state = structuredClone(inputState);
  state.undone.push({ slug: dossier.slug, claimId, action, text: after?.text ?? "", urls: change.evidence.map(({ url }) => url) });
  return { dossier, state };
}
