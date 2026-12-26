// One small dossier, one source list and one proposal that passes every rule.
// Tests copy these and change a single thing.
export const sources = [
  { domain: "congress.gov", kind: "primary", owner: "Library of Congress" },
  { domain: "everycrsreport.com", kind: "primary", owner: "Library of Congress" },
  { domain: "uscourts.gov", kind: "primary", owner: "U.S. federal courts" },
  { domain: "pewresearch.org", kind: "research", owner: "Pew Research Center" },
  { domain: "apnews.com", kind: "newsroom", owner: "The Associated Press" },
  { domain: "npr.org", kind: "newsroom", owner: "NPR" },
  { domain: "thedispatch.com", kind: "newsroom", owner: "Dispatch Media" },
  { domain: "scotusblog.com", kind: "newsroom", owner: "Dispatch Media" },
];

export const CRS = "https://www.congress.gov/crs-product/R1";
export const COURT = "https://www.uscourts.gov/opinions/ruling";
export const PEW = "https://www.pewresearch.org/study";
export const AP = "https://apnews.com/article/ruling";
export const NPR = "https://www.npr.org/ruling";
export const DISPATCH = "https://thedispatch.com/ruling";
export const SCOTUSBLOG = "https://www.scotusblog.com/ruling";

export const PASSAGE = "the court of appeals allowed the policy to take effect on July 17, 2026";
const pageText = `Background. On appeal, ${PASSAGE}. The case continues.`;
export const pages = () => new Map([CRS, COURT, PEW, AP, NPR, DISPATCH, SCOTUSBLOG].map((url) => [url, pageText]));

export const dossier = () => ({
  slug: "test-topic",
  shortTitle: "Test topic",
  commonGround: "The policy is contested in court.",
  documented: [
    { id: "policy-status", title: "The policy is blocked.", text: "A district court blocked the policy in 2025.", sources: ["test-crs"] },
    { id: "policy-scope", title: "The policy has limits.", text: "It applies to recent arrivals.", sources: ["test-crs"] },
  ],
  consensus: [
    { id: "costs", title: "Costs are rising.", text: "Most studies find rising costs.", sources: ["test-crs", "test-pew"] },
    { id: "delays", title: "Delays are common.", text: "Cases take years.", sources: ["test-crs"] },
  ],
  uncertainties: [
    { id: "net-effect", title: "What is the net effect?", text: "Evidence is limited.", sources: ["test-pew"] },
    { id: "news-linked", title: "Will it last?", text: "Appeals are pending.", sources: ["test-crs"] },
    { id: "free-question", title: "Who benefits?", text: "Unclear.", sources: ["test-crs"] },
  ],
  perspectives: [{ name: "A", sources: ["test-crs"] }],
  drivers: [{ name: "D", questions: ["net-effect", "watch-1"], stances: ["s"] }],
  resolutionConditions: ["A final ruling."],
  sources: [
    { id: "test-crs", title: "CRS report", publisher: "Congressional Research Service", url: CRS, type: "Government analysis", published: "2025" },
    { id: "test-pew", title: "Pew study", publisher: "Pew Research Center", url: PEW, type: "Independent research", published: "2025" },
  ],
  revisions: [{ date: "2026-08-15", tiers: [], summary: "First published." }],
});

export const state = () => ({ lastChecked: null, handledRuns: [], spendCents: {}, paused: null, undone: [], notified: {}, outbox: [] });

const NEW_SOURCES = {
  [COURT]: { title: "Opinion", publisher: "U.S. Court of Appeals", type: "Primary source", published: "July 17, 2026" },
  [AP]: { title: "Court allows policy", publisher: "The Associated Press", type: "News reporting", published: "July 17, 2026" },
  [NPR]: { title: "Court allows policy", publisher: "NPR", type: "News reporting", published: "July 17, 2026" },
  [DISPATCH]: { title: "Court allows policy", publisher: "The Dispatch", type: "News reporting", published: "July 17, 2026" },
  [SCOTUSBLOG]: { title: "Court allows policy", publisher: "SCOTUSblog", type: "News reporting", published: "July 17, 2026" },
};
const EXISTING = { [CRS]: "test-crs", [PEW]: "test-pew" };
export const cite = (url, passage = PASSAGE) =>
  EXISTING[url] ? { sourceId: EXISTING[url], source: null, url, passage } : { sourceId: null, source: { ...NEW_SOURCES[url] }, url, passage };

export const current = (d, id) => {
  if (id === "common-ground") return { title: "Common record", text: d.commonGround, tier: null };
  for (const [key, tier] of [["documented", "Documented"], ["consensus", "Broadly supported"], ["uncertainties", "Still unresolved"]]) {
    const claim = d[key].find((item) => item.id === id);
    if (claim) return { title: claim.title, text: claim.text, tier };
  }
};

export const change = (overrides = {}) => ({
  slug: "test-topic",
  action: "revise",
  claimId: "policy-status",
  before: current(dossier(), "policy-status"),
  after: { title: "The policy is in effect.", text: "An appeals court let the policy take effect on July 17, 2026.", tier: "Documented" },
  reason: "An appeals court ruling changed the policy's status.",
  evidence: [cite(COURT)],
  ...overrides,
});

export const addChange = (tier, evidence, overrides = {}) =>
  change({ action: "add", claimId: null, before: null, after: { title: "A new claim.", text: "The policy took effect.", tier }, evidence, ...overrides });
