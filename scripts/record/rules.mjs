// The publishing rules that code can check. Proposals come from an agent that
// reads the open web, so everything in them is untrusted data.
import { claimFlag, COMMON_GROUND, currentClaim, sameClaim, TIER_KEYS } from "./claims.mjs";
import { normalize, passageFound, wordCount } from "./passages.mjs";

export const LIMITS = { changes: 3, evidence: 6, title: 120, text: 600, reason: 300, passageMin: 8, passageMax: 50, sourceField: 200, url: 1000 };

const ACTIONS = ["add", "revise", "relabel", "remove", "confirm"];
const TYPES_BY_KIND = {
  primary: ["Primary source", "Government analysis"],
  research: ["Independent research", "Expert consensus"],
  newsroom: ["News reporting"],
};

function fail(message) {
  throw new Error(`Invalid proposal: ${message}`);
}

function object(value, keys, name) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(`${name} must be an object`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) fail(`${name} has unknown key "${key}"`);
  for (const key of keys) if (!Object.hasOwn(value, key)) fail(`${name} is missing "${key}"`);
}

function string(value, name, max) {
  if (typeof value !== "string" || !value.trim()) fail(`${name} must be non-empty text`);
  if (value.length > max) fail(`${name} is longer than ${max} characters`);
}

/** Text that will be published: no markup, links or control characters. */
function plain(value, name, max) {
  string(value, name, max);
  if (/[<>\p{Cc}\u202a-\u202e\u2066-\u2069]|https?:|www\./iu.test(value)) fail(`${name} must be plain text`);
}

function claimText(value, name, { published }) {
  object(value, ["title", "text", "tier"], name);
  const text = published ? plain : string;
  text(value.title, `${name}.title`, published ? LIMITS.title : 5000);
  text(value.text, `${name}.text`, published ? LIMITS.text : 5000);
  if (value.tier !== null && !Object.hasOwn(TIER_KEYS, value.tier)) fail(`${name}.tier is unknown`);
}

function parseEvidence(evidence, name) {
  object(evidence, ["sourceId", "source", "url", "passage"], name);
  string(evidence.url, `${name}.url`, LIMITS.url);
  string(evidence.passage, `${name}.passage`, 5000);
  if ((evidence.sourceId === null) === (evidence.source === null)) fail(`${name} needs either sourceId or source`);
  if (evidence.sourceId !== null) return string(evidence.sourceId, `${name}.sourceId`, LIMITS.sourceField);
  object(evidence.source, ["title", "publisher", "type", "published"], `${name}.source`);
  for (const key of ["title", "publisher", "type", "published"]) plain(evidence.source[key], `${name}.source.${key}`, LIMITS.sourceField);
}

/** Parses and shape-checks a proposal. Any problem rejects the whole run. */
export function parseProposal(json, slugs) {
  let value;
  try {
    value = JSON.parse(json);
  } catch {
    fail("not valid JSON");
  }
  object(value, ["version", "checked", "changes"], "proposal");
  if (value.version !== 1) fail("unknown version");
  if (!Array.isArray(value.checked)) fail("checked must be a list");
  for (const slug of slugs) if (!value.checked.includes(slug)) fail(`checked does not cover ${slug}`);
  if (!Array.isArray(value.changes)) fail("changes must be a list");
  if (value.changes.length > LIMITS.changes) fail(`at most ${LIMITS.changes} changes`);

  value.changes.forEach((change, i) => {
    const name = `changes[${i}]`;
    object(change, ["slug", "action", "claimId", "before", "after", "reason", "evidence"], name);
    if (!slugs.includes(change.slug)) fail(`${name}.slug is unknown`);
    if (!ACTIONS.includes(change.action)) fail(`${name}.action is unknown`);
    const isAdd = change.action === "add";
    const hasAfter = ["add", "revise", "relabel"].includes(change.action);
    if (isAdd !== (change.claimId === null)) fail(`${name}.claimId does not fit "${change.action}"`);
    if (!isAdd) string(change.claimId, `${name}.claimId`, LIMITS.sourceField);
    if (isAdd !== (change.before === null)) fail(`${name}.before does not fit "${change.action}"`);
    if (hasAfter !== (change.after !== null)) fail(`${name}.after does not fit "${change.action}"`);
    if (change.before) claimText(change.before, `${name}.before`, { published: false });
    if (change.after) claimText(change.after, `${name}.after`, { published: change.action !== "relabel" });
    plain(change.reason, `${name}.reason`, LIMITS.reason);
    if (!Array.isArray(change.evidence) || !change.evidence.length || change.evidence.length > LIMITS.evidence) fail(`${name}.evidence needs 1 to ${LIMITS.evidence} entries`);
    change.evidence.forEach((item, j) => parseEvidence(item, `${name}.evidence[${j}]`));
  });
  return value;
}

/** The address without its #fragment, or null if it isn't a plain https page. */
export function pageAddress(url) {
  const parsed = URL.parse(url);
  if (!parsed || parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) return null;
  parsed.hash = "";
  return parsed.href;
}

export function approvedSource(url, sources) {
  const address = pageAddress(url);
  if (!address) return null;
  const host = new URL(address).hostname;
  return sources.find(({ domain }) => host === domain || host.endsWith(`.${domain}`)) ?? null;
}

function checkEvidence(evidence, { dossier, sources, pages }, reasons) {
  const site = approvedSource(evidence.url, sources);
  if (!site) reasons.push(`${evidence.url} is not an https page on the approved source list`);
  const words = wordCount(evidence.passage);
  if (words < LIMITS.passageMin || words > LIMITS.passageMax) reasons.push(`the passage must be ${LIMITS.passageMin} to ${LIMITS.passageMax} words, not ${words}`);

  const address = pageAddress(evidence.url);
  const page = [...pages].filter(([url]) => address && pageAddress(url) === address).map(([, text]) => text);
  let genuine = false;
  if (!page.length) reasons.push(`${evidence.url} was not opened in this run`);
  else if (!(genuine = page.some((text) => passageFound(evidence.passage, text)))) reasons.push(`the passage does not appear on ${evidence.url}`);

  if (evidence.sourceId !== null) {
    const source = dossier.sources.find(({ id }) => id === evidence.sourceId);
    if (!source) reasons.push(`unknown source "${evidence.sourceId}"`);
    else if (!address || pageAddress(source.url) !== address) reasons.push(`source "${evidence.sourceId}" is a different page`);
  } else if (site && !TYPES_BY_KIND[site.kind].includes(evidence.source.type)) {
    reasons.push(`type "${evidence.source.type}" does not fit ${site.domain}`);
  }
  return { site, genuine: Boolean(site) && genuine };
}

function checkSupport(change, sites, reasons) {
  const owners = new Set(sites.map(({ owner }) => owner));
  if (sites.length && sites.every(({ kind }) => kind === "newsroom") && owners.size < 2) {
    reasons.push("a change resting only on news needs two newsrooms with different owners");
  }
  if (change.after?.tier === "Documented" && !sites.some(({ kind }) => kind === "primary")) reasons.push("Documented needs a primary source");
  if (change.after?.tier === "Broadly supported" && owners.size < 2) reasons.push("Broadly supported needs two different publishers");
}

const repeats = (a, b) => normalize(a.title) === normalize(b.title) || normalize(a.text) === normalize(b.text);

function checkTarget(change, dossier, newsQuestions, reasons) {
  const { action, claimId, before, after } = change;
  if (action === "add") {
    if (after.tier === null) reasons.push("a new claim needs a tier");
    if (Object.values(TIER_KEYS).some((key) => dossier[key].some((claim) => repeats(after, claim)))) reasons.push("the record already has this claim");
    return;
  }
  const current = currentClaim(dossier, claimId);
  if (!current) return void reasons.push(`there is no claim "${claimId}"`);
  if (!sameClaim(before, current)) reasons.push("the change was not written against the current text");

  if (claimId === COMMON_GROUND) {
    if (!["revise", "confirm"].includes(action)) reasons.push("the common record can only be revised or confirmed");
    if (after && after.tier !== null) reasons.push("the common record has no tier");
    if (after && after.title !== current.title) reasons.push("the common record keeps its title");
  } else if (after && after.tier === null) reasons.push("a claim needs a tier");

  if (action === "revise" && (after.tier !== current.tier || (after.title === current.title && after.text === current.text))) {
    reasons.push("revise must change the wording and keep the tier");
  }
  if (action === "relabel" && (after.tier === current.tier || after.title !== current.title || after.text !== current.text)) {
    reasons.push("relabel must change the tier and keep the wording");
  }
  if (action === "confirm" && !claimFlag(dossier, claimId)) reasons.push("confirm needs a claim that has a flag");

  if ((action === "remove" || action === "relabel") && claimId !== COMMON_GROUND) {
    const used = [...dossier.drivers.flatMap(({ questions }) => questions), ...newsQuestions];
    if (current.tier === "Still unresolved" && used.includes(claimId)) reasons.push(`other sections refer to "${claimId}"`);
    if (dossier[TIER_KEYS[current.tier]].length === 1) reasons.push(`"${claimId}" is the last claim in its tier`);
  }
}

export function wasUndone(change, undone) {
  const text = normalize(change.after?.text ?? "");
  const urls = change.evidence.map(({ url }) => pageAddress(url));
  return undone.some((entry) =>
    entry.slug === change.slug &&
    (entry.claimId === change.claimId || change.action === "add") &&
    (normalize(entry.text) === text || entry.urls.some((url) => urls.includes(pageAddress(url)))));
}

/**
 * Checks one parsed change. `pages` maps each URL the agent opened to the text
 * recorded for it. `passageGenuine` is true when every quote is real, even if
 * another rule fails; only then may the change cast doubt on the current text.
 */
export function checkChange(change, { dossier, sources, pages, state, newsQuestions = [] }) {
  const reasons = [];
  checkTarget(change, dossier, newsQuestions, reasons);
  const evidence = change.evidence.map((item) => checkEvidence(item, { dossier, sources, pages }, reasons));
  checkSupport(change, evidence.map(({ site }) => site).filter(Boolean), reasons);
  if (change.action !== "confirm" && wasUndone(change, state.undone)) reasons.push("the owner has undone this change before");
  return {
    ok: reasons.length === 0,
    passageGenuine: evidence.length > 0 && evidence.every(({ genuine }) => genuine),
    reasons,
  };
}

/** Indexes of changes that target or add the same claim; none of them is safe to apply. */
export function rejectConflicts(changes) {
  const clash = (a, b) => a.slug === b.slug && a.claimId === b.claimId && (a.claimId !== null || repeats(a.after, b.after));
  return new Set(changes.flatMap((change, i) => changes.some((other, j) => i !== j && clash(change, other)) ? [i] : []));
}
