import type { Dossier, EvidenceItem } from "../data";

export type Guide = Pick<Dossier, "slug" | "shortTitle" | "documented" | "consensus" | "uncertainties" | "drivers" | "sources"> & {
  date: string;
  positions: string[];
};

export const examples: Record<string, string> = {
  "immigration-enforcement-due-process": "Can ICE deport someone without a hearing?",
  "youth-social-media-restrictions": "Does social media cause depression in teens?",
  "ai-data-centers-energy-demand": "Will AI data centers raise my electricity bill?",
};

// Each route describes a question we can illuminate. Terms select a reading
// path, never a verdict. Keep all evidence and positions in the live dossier.
type Issue = {
  title: string;
  check: string;
  terms: RegExp;
  facts: string[];
  driver: string;
  question: string;
};
type Topic = { subject: RegExp; context?: RegExp; issues: Issue[] };

export const topics: Record<string, Topic> = {
  "immigration-enforcement-due-process": {
    subject: /\b(immigration|immigrants?|migrants?|deport\w*|expedited removal|alien enemies act|asylum|undocumented|ice (agents?|raids?|arrests?|detention|officers?|enforcement)|border patrol)\b/,
    context: /^(?=.*\bice\b)(?=.*\b(detain\w*|arrest\w*|raid\w*|warrant\w*|hearings?|courts?|due process|detention|remov\w*)\b)/,
    issues: [
      {
        title: "Removal without a full hearing",
        check: "Which removal procedure is being used? Does the story distinguish a full hearing from other opportunities to challenge a decision?",
        terms: /\b(hearings?|expedited|fast track|judges?|courts?|appeals?|trials?|due process|asylum|without review|see a judge)\b/,
        facts: ["expedited-removal", "rules-vary", "constitutional-limits"],
        driver: "Meaning of due process", question: "fast-track-procedure",
      },
      {
        title: "Limits on enforcement power",
        check: "Which power is at issue — arrest, detention or removal? Look for the legal authority cited for that specific step.",
        terms: /\b(constitution\w*|detain\w*|detention\w*|arrest\w*|raids?|warrants?|notice|rights?|alien enemies act|habeas|fourth|fifth|custody|legal\w*)\b/,
        facts: ["constitutional-limits", "rules-vary", "federal-responsibility"],
        driver: "Meaning of due process", question: "fast-track-procedure",
      },
      {
        title: "Speed and mistakes in removal cases",
        check: "Does the comparison track both waiting times and mistakes for similar cases?",
        terms: /\b(errors?|mistak\w*|wrong\w*|delays?|backlogs?|fast\w*|slow\w*|speed\w*|accuracy|citizens?|appeal\w*)\b/,
        facts: ["rules-vary", "shared-purposes", "expedited-removal"],
        driver: "Cost of error", question: "speed-vs-error",
      },
      {
        title: "Who enforces U.S. immigration law",
        check: "Which agency took the action, and what role did local officials play?",
        terms: /\b(enforce\w*|federal|local|police|agents?|officers?|border patrol|ice|deport\w*|removals?)\b/,
        facts: ["federal-responsibility", "constitutional-limits", "expedited-removal"],
        driver: "Institutional trust", question: "speed-vs-error",
      },
    ],
  },
  "youth-social-media-restrictions": {
    subject: /\b(social (media|networks?|networking|platforms?|apps?)|instagram|snapchat|tik ?tok|facebook|youtube|reddit|twitch|online platforms?)\b/,
    context: /\b(age (checks?|verification|assurance|gates?)|verify\w* age)\b.*\b(online|platforms?|apps?|websites?)\b/,
    issues: [
      {
        title: "Age checks and privacy",
        check: "What information does the age check collect? Who can keep it, and how can someone challenge a mistake?",
        terms: /\b(age (checks?|verification|assurance|gates?)|verify\w*|identity|ids?|privacy|personal data|parental consent)\b/,
        facts: ["design-reduces-risk", "category-too-broad"],
        driver: "Rights and agency", question: "age-assurance-privacy",
      },
      {
        title: "Age limits on social media",
        check: "Is the proposal a minimum age, a parental consent rule or a limit on specific features?",
        terms: /\b(bans?|bann\w*|restrict\w*|block\w*|prohibit\w*|minimum age|age limits?|under \d+|delay\w*|barred|limits?)\b/,
        facts: ["benefits-and-harms", "causal-claim", "near-universal-use"],
        driver: "Policy precision", question: "age-limits",
      },
      {
        title: "Social media and teen health",
        check: "Did researchers measure a link or test a cause? Check which teens they studied and what they compared.",
        terms: /\b(depress\w*|anxiety|anxious|mental|health\w*|suicid\w*|harm\w*|addict\w*|lonel\w*|sleep|well ?being|caus\w*|danger\w*|bad for|hurts?|brain\w*)\b/,
        facts: ["causal-claim", "category-too-broad", "benefits-and-harms"],
        driver: "Evidence threshold", question: "age-limits",
      },
      {
        title: "Online safety and connection",
        check: "Which feature or activity is being measured? What would a teenager do in its place?",
        terms: /\b(algorithms?|feeds?|design\w*|saf\w*|risks?|harass\w*|bully\w*|friends?|belonging|support|communit\w*|benefit\w*|isolation)\b/,
        facts: ["benefits-and-harms", "design-reduces-risk", "category-too-broad"],
        driver: "Baseline comparison", question: "age-limits",
      },
      {
        title: "How teens use social media",
        check: "Does the figure measure having an account, daily use or time online? Check the age range and survey year.",
        terms: /\b(teens?|teenagers?|teenage|adolescen\w*|kids?|children|child|youth|young people|minors?|students?|preteen\w*|parents?|families)\b/,
        facts: ["near-universal-use", "benefits-and-harms", "category-too-broad"],
        driver: "Baseline comparison", question: "age-limits",
      },
    ],
  },
  "ai-data-centers-energy-demand": {
    subject: /\b(data ?cent(?:er|re)s?|server farms?)\b/,
    context: /\b(ai|a i|artificial intelligence|chat ?gpt|openai|large language models?|generative ai|gpus?)\b/,
    issues: [
      {
        title: "Who pays for new power infrastructure",
        check: "Does the claim cite a local utility rate decision? Check who pays for new lines and what happens if demand falls short.",
        terms: /\b(bills?|ratepayers?|electric(?:ity)? rates?|utility rates?|utility costs?|energy prices?|electricity prices?|power prices?|grid costs?|power costs?|energy costs?|electricity costs?|who pays?)\b/,
        facts: ["location-matters", "demand-growth-2025"],
        driver: "Who pays", question: "who-pays",
      },
      {
        title: "Where the electricity comes from",
        check: "Is this a forecast or a measurement? Check whether it describes local electricity production or a global average.",
        terms: /\b(coal|gas|nuclear|renewable\w*|solar|wind power|fossil fuels?|emissions?|carbon|climate|power plants?|clean energy|generation)\b/,
        facts: ["supply-mix", "demand-growth-2025"],
        driver: "Time horizon", question: "demand-projections",
      },
      {
        title: "Efficiency and total electricity use",
        check: "Does the number measure power per task or total electricity use across all tasks?",
        terms: /\b(efficien\w*|per (query|prompt|task|search)|rebound|energy savings?)\b/,
        facts: ["efficiency-rebound", "demand-growth-2025"],
        driver: "Forecasts", question: "demand-projections",
      },
      {
        title: "Pressure on local power grids",
        check: "Which grid and which hours does the estimate cover? Compare peak demand with available capacity there.",
        terms: /\b(grids?|blackouts?|outages?|utilities|substations?|transmission|local power|u s electricity|us electricity)\b/,
        facts: ["location-matters", "global-share-2024"],
        driver: "System boundary", question: "who-pays",
      },
      {
        title: "Electricity demand from data centers",
        check: "Does the estimate cover AI alone or all data centers? Check the year and whether the figure is a projection.",
        terms: /\b(electric\w*|energy|power|megawatts?|gigawatts?|twh|kwh|terawatt\w*|watt\w*)\b/,
        facts: ["global-share-2024", "demand-growth-2025", "efficiency-rebound"],
        driver: "Forecasts", question: "demand-projections",
      },
    ],
  },
};

const clean = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const withoutLinks = (text: string) => text.replace(/(?:https?:\/\/|www\.)\S+/gi, " ").trim();

export function matchClaim(input: string, guides: Guide[]) {
  const text = clean(withoutLinks(input.slice(0, 2000)));
  return guides.flatMap(guide => {
    const topic = topics[guide.slug];
    if (!topic) return [];
    const primary = topic.subject.test(text);
    // "AI" also appears in topics like hiring and copyright. Require an energy signal.
    if (!primary && guide.slug === "ai-data-centers-energy-demand" &&
        !/\b(electric\w*|grids?|energy|power|utilities|utility|ratepayers?|emissions?|carbon|climate|renewables?|solar|kwh|twh|watts?|megawatts?|gigawatts?)\b/.test(text)) return [];
    const issues = topic.issues.filter(issue => issue.terms.test(text));
    if (!primary && !(topic.context?.test(text) && issues.length)) return [];
    // A platform name and a generic word like "ban" could refer to a
    // corporate sale or national security dispute rather than youth policy.
    if (guide.slug === "youth-social-media-restrictions" &&
        !/\b(teens?|teenage\w*|adolescen\w*|kids?|children|child\w*|youth|young\w*|minors?|students?|preteen\w*|parents?|families|ages?|aged|under \d+|schools?|pediatric\w*)\b/.test(text)) {
      return [{ guide, issues: [] }];
    }
    return [{ guide, issues }];
  });
}

export function reading(guide: Guide, issue: Issue) {
  // Resolve permanent IDs against the current tiers. Never present flagged
  // findings or facts moved to the open questions as established evidence.
  const valid = (item: EvidenceItem) => !item.flag && item.sources.some(id => guide.sources.some(s => s.id === id));
  const facts = issue.facts.flatMap(id => {
    const record = guide.documented.find(i => i.id === id);
    const item = record ?? guide.consensus.find(i => i.id === id);
    return item && valid(item) ? [{ item, label: record ? "Documented" : "Broadly supported" }] : [];
  }).slice(0, 2);
  const question = guide.uncertainties.find(item => item.id === issue.question && valid(item));
  const driver = guide.drivers.find(d => d.name === issue.driver);
  return { facts, question, driver };
}
