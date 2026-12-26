// Dossier content lives in content/dossiers/<slug>.json, one file per debate.
// tests/content.test.mjs checks every file against the rules below (cited
// source ids exist, question ids resolve, one stance per position, ...).
import immigration from "../content/dossiers/immigration-enforcement-due-process.json";
import youthSocialMedia from "../content/dossiers/youth-social-media-restrictions.json";
import aiEnergy from "../content/dossiers/ai-data-centers-energy-demand.json";
import recordState from "../content/record/state.json";

export { formatDay } from "./record";

/** When automatic checks last finished; null until they have run on this branch. */
export const lastChecked: string | null = recordState.lastChecked;

export type SourceType = "Primary source" | "Government analysis" | "Expert consensus" | "Independent research" | "News reporting";

export type Source = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  type: SourceType;
  published: string;
};

export type EvidenceItem = {
  /** Permanent: anchors, drivers, news rules and the automatic updater refer to it. */
  id: string;
  title: string;
  text: string;
  sources: string[];
  /** Optional short wording. The updater replaces the whole item on revision. */
  brief?: string;
  /** Set when evidence casts doubt on the claim but no replacement has passed the checks. */
  flag?: { since: string; reason: string };
};

/** A claim as it stood before or after a logged change. */
export type ClaimText = { title: string; text: string; tier: string | null };

export type Perspective = {
  name: string;
  thesis: string;
  case: string[];
  values: string[];
  /** The risk this position is most concerned to avoid, in one sentence. */
  worry: string;
  sources: string[];
};

export type Driver = {
  name: string;
  explanation: string;
  /** Uncertainty ids, or "watch-N" for the Nth resolution condition, that bear on this driver. */
  questions: string[];
  /** How each position (in order) answers this consideration. */
  stances: string[];
};

export type Revision = {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** Evidence tiers the change touched. */
  tiers: string[];
  summary: string;
  /** Present on entries written by the automatic updater. */
  id?: string;
  by?: "automatic" | "correction";
  changes?: {
    claimId: string;
    action: string;
    before: ClaimText | null;
    after: ClaimText | null;
    evidence: { sourceId: string; publisher: string; url: string; passage: string }[];
    /** What scripts/record/apply.mjs needs to restore the earlier claim. */
    undo?: { index: number | null; claimSources: string[] | null; sources: Source[] };
  }[];
};

export type Dossier = {
  slug: string;
  number: string;
  category: string;
  shortTitle: string;
  title: string;
  question: string;
  deck: string;
  commonGround: string;
  /** Set by the automatic updater when it revises or doubts the common record. */
  commonGroundSources?: string[];
  commonGroundFlag?: { since: string; reason: string };
  accent: "rust" | "ochre" | "green";
  readTime: string;
  lastReviewed: string;
  briefing: { disagreements: [string, string]; question: string };
  documented: EvidenceItem[];
  consensus: EvidenceItem[];
  uncertainties: EvidenceItem[];
  perspectives: Perspective[];
  drivers: Driver[];
  resolutionConditions: string[];
  /** Newest first. */
  revisions: Revision[];
  sources: Source[];
};

export const dossiers = ([immigration, youthSocialMedia, aiEnergy] as Dossier[])
  .sort((a, b) => a.number.localeCompare(b.number));

export function getDossier(slug: string) {
  return dossiers.find((dossier) => dossier.slug === slug);
}

/** Resolves an open-question id ("age-limits" or "watch-2") to its label and on-page anchor. */
export function openQuestion(dossier: Dossier, id: string) {
  const watch = /^watch-(\d+)$/.exec(id);
  if (watch) {
    const text = dossier.resolutionConditions[Number(watch[1]) - 1];
    return text ? { id, label: text, anchor: `#${id}`, kind: "Evidence worth watching" as const } : null;
  }
  const item = dossier.uncertainties.find((uncertainty) => uncertainty.id === id);
  return item ? { id, label: item.title, anchor: `#q-${id}`, kind: "Still unresolved" as const } : null;
}
