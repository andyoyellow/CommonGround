export type Source = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  type: "Primary source" | "Government analysis" | "Expert consensus" | "Independent research";
  published: string;
};

export type EvidenceItem = {
  title: string;
  text: string;
  sources: string[];
};

export type Perspective = {
  name: string;
  thesis: string;
  case: string[];
  values: string[];
  sources: string[];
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
  accent: "rust" | "ochre" | "green";
  readTime: string;
  lastReviewed: string;
  documented: EvidenceItem[];
  consensus: EvidenceItem[];
  uncertainties: EvidenceItem[];
  perspectives: Perspective[];
  drivers: { name: string; explanation: string }[];
  resolutionConditions: string[];
  sources: Source[];
};

export const dossiers: Dossier[] = [
  {
    slug: "immigration-enforcement-due-process",
    number: "01",
    category: "Rights & government",
    shortTitle: "Immigration enforcement and due process",
    title: "Immigration enforcement and due process",
    question: "How should the United States enforce immigration law while protecting due process?",
    deck: "The argument is often framed as enforcement versus compassion. The harder question is how much process is workable, and constitutionally required, when the government exercises a sweeping civil power.",
    commonGround: "The federal government has broad statutory authority to arrest, detain, and remove noncitizens. That authority is not unlimited: constitutional protections and federal law constrain how enforcement may be carried out.",
    accent: "rust",
    readTime: "8 min read",
    lastReviewed: "August 15, 2026",
    documented: [
      {
        title: "Interior enforcement is primarily a federal responsibility.",
        text: "Immigration and Customs Enforcement is the principal agency responsible for immigration enforcement inside the United States, with authority grounded in the Immigration and Nationality Act.",
        sources: ["imm-crs-arrests", "imm-usc-1357"],
      },
      {
        title: "Expedited removal can bypass a full immigration-court hearing.",
        text: "For certain people found inadmissible, federal law permits an immigration officer to issue a removal order without the ordinary hearing and administrative-review process.",
        sources: ["imm-crs-expedited", "imm-usc-1225"],
      },
      {
        title: "Enforcement authority has constitutional limits.",
        text: "Congressional Research Service analysis identifies Fourth Amendment constraints on immigration arrests and ongoing Fifth Amendment questions involving detention and removal procedures. In 2025 the Supreme Court held that people detained for removal under the Alien Enemies Act must receive notice and a real opportunity to seek habeas review.",
        sources: ["imm-crs-arrests", "imm-crs-detention", "imm-scotus-jgg"],
      },
    ],
    consensus: [
      {
        title: "Both enforcement and procedural accuracy serve legitimate public purposes.",
        text: "A functioning immigration system must be able to execute lawful decisions, distinguish between legally different cases, and correct consequential errors.",
        sources: ["imm-crs-arrests", "imm-crs-expedited"],
      },
      {
        title: "The legal rules differ by posture and circumstance.",
        text: "The process available can depend on factors including admission status, time in the country, the statutory basis for detention, and whether a protection claim is raised.",
        sources: ["imm-crs-expedited", "imm-crs-detention"],
      },
    ],
    uncertainties: [
      {
        title: "How much procedure is enough in fast-track cases?",
        text: "Courts continue to weigh what process the Constitution requires for people subject to expanded expedited-removal procedures.",
        sources: ["imm-crs-expedited"],
      },
      {
        title: "What is the real-world tradeoff between speed and error?",
        text: "The public record does not yield one stable, system-wide estimate of how added review would affect processing time, detention, mistaken removals, or absconding.",
        sources: ["imm-crs-arrests", "imm-crs-detention", "imm-eoir-stats"],
      },
    ],
    perspectives: [
      {
        name: "Make lawful removal credible",
        thesis: "A system that cannot promptly carry out final or clearly authorized removal decisions weakens the rule of law and encourages further irregular migration.",
        case: [
          "Congress has already granted significant enforcement authority; the executive should be able to use it consistently.",
          "Long, duplicative proceedings can impose public costs and make final decisions practically unenforceable.",
          "Procedural safeguards should target genuine risk of error without turning every case into years of litigation.",
        ],
        values: ["Rule of law", "State capacity", "Deterrence"],
        sources: ["imm-crs-arrests", "imm-crs-expedited"],
      },
      {
        name: "Build accuracy into enforcement",
        thesis: "When detention or removal can separate families or return someone to danger, meaningful notice, counsel access, and neutral review are essential protections rather than obstacles.",
        case: [
          "Immigration categories are complex, and a rapid encounter may not surface citizenship, lawful status, or a protection claim.",
          "Government power is more legitimate when people can understand and contest the case against them.",
          "Efficiency should come from better administration, not from eliminating review where the cost of error is severe.",
        ],
        values: ["Due process", "Human dignity", "Error prevention"],
        sources: ["imm-crs-expedited", "imm-crs-detention"],
      },
      {
        name: "Triage by risk and case strength",
        thesis: "Enforcement resources and procedural depth should vary with public-safety risk, flight risk, legal complexity, and the consequences of a mistaken decision.",
        case: [
          "Uniformly maximal enforcement and uniformly maximal process both ignore meaningful differences among cases.",
          "Clear cases can move quickly while complex protection or status claims receive more review.",
          "Transparent priorities make a resource-constrained system more predictable and accountable.",
        ],
        values: ["Proportionality", "Pragmatism", "Accountability"],
        sources: ["imm-crs-arrests", "imm-crs-expedited"],
      },
    ],
    drivers: [
      { name: "Cost of error", explanation: "People weigh mistaken release, prolonged detention, and wrongful removal differently." },
      { name: "Meaning of due process", explanation: "The dispute is partly about which safeguards are constitutionally required versus prudent policy choices." },
      { name: "Institutional trust", explanation: "Confidence in agencies, courts, and elected officials changes how much discretion people are willing to grant." },
      { name: "Predicted behavior", explanation: "Sides make different forecasts about whether speed, detention, or review most affects future migration and compliance." },
    ],
    resolutionConditions: [
      "Comparable public data on case outcomes, processing time, detention, appearance rates, and identified errors.",
      "Clearer court rulings on due-process requirements in expanded expedited removal.",
      "Field-tested procedures that measurably improve speed without increasing consequential mistakes.",
    ],
    sources: [
      { id: "imm-crs-arrests", title: "Immigration Arrests in the Interior of the United States: A Primer", publisher: "Congressional Research Service", url: "https://www.congress.gov/crs-products/product/pdf/LSB/LSB10362/4", type: "Government analysis", published: "June 13, 2025" },
      { id: "imm-crs-expedited", title: "The Department of Homeland Security’s Authority to Expand Expedited Removal", publisher: "Congressional Research Service", url: "https://www.congress.gov/crs-products/product/pdf/LSB/LSB10336/7", type: "Government analysis", published: "September 18, 2025" },
      { id: "imm-usc-1225", title: "8 U.S.C. § 1225 — Inspection by immigration officers; expedited removal", publisher: "U.S. Code (via Cornell Legal Information Institute)", url: "https://www.law.cornell.edu/uscode/text/8/1225", type: "Primary source", published: "Current law" },
      { id: "imm-usc-1357", title: "8 U.S.C. § 1357 — Powers of immigration officers and employees", publisher: "U.S. Code (via Cornell Legal Information Institute)", url: "https://www.law.cornell.edu/uscode/text/8/1357", type: "Primary source", published: "Current law" },
      { id: "imm-scotus-jgg", title: "Trump v. J.G.G., No. 24A931 (per curiam)", publisher: "Supreme Court of the United States", url: "https://www.supremecourt.gov/opinions/24pdf/24a931_2c83.pdf", type: "Primary source", published: "April 7, 2025" },
      { id: "imm-eoir-stats", title: "Workload and Adjudication Statistics", publisher: "Executive Office for Immigration Review, U.S. Department of Justice", url: "https://www.justice.gov/eoir/workload-and-adjudication-statistics", type: "Primary source", published: "Updated regularly" },
      { id: "imm-crs-detention", title: "Immigration Detention: A Legal Overview", publisher: "Congressional Research Service", url: "https://www.congress.gov/crs_external_products/R/PDF/R45915/R45915.1.pdf", type: "Government analysis", published: "Updated 2025" },
    ],
  },
  {
    slug: "youth-social-media-restrictions",
    number: "02",
    category: "Youth & society",
    shortTitle: "Youth social-media restrictions",
    title: "Youth and social-media restrictions",
    question: "Should governments restrict young people’s access to social media?",
    deck: "Concern about youth well-being is widespread. The evidence supports neither complacency nor a single simple ban—because different designs, uses, and young people can produce very different outcomes.",
    commonGround: "Social media is nearly universal among U.S. teenagers. It can expose young people to real harms and provide real connection; the size and direction of effects vary, and population-level causation remains difficult to establish.",
    accent: "ochre",
    readTime: "7 min read",
    lastReviewed: "August 15, 2026",
    documented: [
      {
        title: "Teen social-media use is close to universal.",
        text: "The U.S. Surgeon General reports that up to 95% of people ages 13–17 use a social-media platform, with roughly one-third reporting near-constant use. Pew Research Center’s 2025 survey finds YouTube is used by nearly all teens, and about six in ten or more use TikTok and Instagram.",
        sources: ["social-hhs", "social-pew-2025"],
      },
      {
        title: "Benefits and harms can coexist.",
        text: "The National Academies found risks including exposure to harmful content, distraction, exploitation, and harassment, alongside benefits such as community, expression, and support—especially for some marginalized young people.",
        sources: ["social-nasem"],
      },
      {
        title: "The strongest causal claim remains unsettled.",
        text: "The National Academies’ review did not support concluding that social media causes population-level changes in adolescent health, while also finding that some features can harm some young people.",
        sources: ["social-nasem"],
      },
    ],
    consensus: [
      {
        title: "The category “social media” is too broad for one effect size.",
        text: "Outcomes differ by platform feature, content, intensity, age, vulnerability, and whether use displaces sleep, exercise, or in-person connection.",
        sources: ["social-nasem", "social-hhs", "social-apa"],
      },
      {
        title: "Platforms can reduce foreseeable risks through design and transparency.",
        text: "Both the Surgeon General and National Academies recommend stronger safety standards, researcher access, privacy protections, and age-appropriate product design.",
        sources: ["social-hhs", "social-nasem"],
      },
    ],
    uncertainties: [
      {
        title: "Would age-based access limits improve overall well-being?",
        text: "Evidence is not yet sufficient to predict the net effects of broad restrictions, including displacement to less visible services or loss of beneficial communities.",
        sources: ["social-nasem"],
      },
      {
        title: "Can age assurance work without creating new privacy risks?",
        text: "Reliable age checks may require collecting identifying information; the practical balance among accuracy, inclusion, and data minimization remains unresolved.",
        sources: ["social-ftc", "social-coppa-2025"],
      },
    ],
    perspectives: [
      {
        name: "Set a firm access floor",
        thesis: "When a product’s safety for children has not been demonstrated, society should delay access or require verified parental consent rather than wait for conclusive proof of harm.",
        case: [
          "Children are developmentally vulnerable, while engagement systems are optimized and tested at enormous scale.",
          "Families cannot individually evaluate opaque algorithms or negotiate with dominant platforms.",
          "A clear age rule is easier to understand and enforce than dozens of feature-level restrictions.",
        ],
        values: ["Precaution", "Child protection", "Clear rules"],
        sources: ["social-hhs"],
      },
      {
        name: "Regulate harmful design, not access",
        thesis: "Policy should target manipulative features, unsafe defaults, and data practices because the evidence does not show that all social-media use affects all young people the same way.",
        case: [
          "Feature-specific rules match the evidence better than a broad category ban.",
          "Design standards can protect young people who are online without forcing them to surrender identity documents.",
          "Audits and researcher access can make platforms accountable as the evidence improves.",
        ],
        values: ["Proportionality", "Privacy", "Evidence-led policy"],
        sources: ["social-nasem", "social-ftc"],
      },
      {
        name: "Preserve family and youth agency",
        thesis: "Government should provide tools, literacy, and enforceable safety duties while leaving families and maturing teenagers meaningful control over communication and community.",
        case: [
          "For some young people, online communities provide belonging and access to help that may not exist locally.",
          "Uniform restrictions overlook differences in maturity, need, and family circumstances.",
          "Digital literacy and safer defaults can build durable judgment rather than relying entirely on exclusion.",
        ],
        values: ["Autonomy", "Connection", "Family authority"],
        sources: ["social-nasem"],
      },
    ],
    drivers: [
      { name: "Evidence threshold", explanation: "People disagree on how much causal certainty is needed before acting to protect children." },
      { name: "Baseline comparison", explanation: "The alternative to social media may be healthier activity, another digital service, or deeper isolation." },
      { name: "Rights and agency", explanation: "The debate assigns different weight to youth expression, parental authority, privacy, and state responsibility." },
      { name: "Policy precision", explanation: "A simple age rule may be easier to enforce; targeted design rules may better fit the varied evidence." },
    ],
    resolutionConditions: [
      "Independent longitudinal and experimental research with feature-level usage data from platforms.",
      "Transparent evaluations of age restrictions already adopted in major jurisdictions.",
      "Privacy-preserving age-assurance methods tested for accuracy, exclusion, and real-world circumvention.",
    ],
    sources: [
      { id: "social-hhs", title: "Social Media and Youth Mental Health", publisher: "U.S. Surgeon General", url: "https://www.hhs.gov/surgeongeneral/reports-and-publications/youth-mental-health/social-media/index.html", type: "Government analysis", published: "Reviewed February 19, 2025" },
      { id: "social-nasem", title: "Social Media and Adolescent Health", publisher: "National Academies of Sciences, Engineering, and Medicine", url: "https://www.nationalacademies.org/read/27396", type: "Expert consensus", published: "2024" },
      { id: "social-pew-2025", title: "Teens, Social Media and AI Chatbots 2025", publisher: "Pew Research Center", url: "https://www.pewresearch.org/internet/2025/12/09/teens-social-media-and-ai-chatbots-2025/", type: "Independent research", published: "December 9, 2025" },
      { id: "social-apa", title: "Health Advisory on Social Media Use in Adolescence", publisher: "American Psychological Association", url: "https://www.apa.org/topics/social-media-internet/health-advisory-adolescent-social-media-use", type: "Expert consensus", published: "May 2023" },
      { id: "social-coppa-2025", title: "Children’s Online Privacy Protection Rule (final rule amendments)", publisher: "Federal Trade Commission, Federal Register", url: "https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule", type: "Primary source", published: "April 22, 2025" },
      { id: "social-ftc", title: "Protecting Kids from Stealth Advertising in Digital Media", publisher: "Federal Trade Commission", url: "https://www.ftc.gov/business-guidance/resources/protecting-kids-stealth-advertising-digital-media", type: "Government analysis", published: "2023" },
    ],
  },
  {
    slug: "ai-data-centers-energy-demand",
    number: "03",
    category: "Technology & economy",
    shortTitle: "AI data centers and energy demand",
    title: "AI data centers and the energy system",
    question: "How should communities meet AI’s growing electricity demand?",
    deck: "AI’s energy footprint is rising quickly but unevenly. The central policy choice is not simply growth or restraint—it is who builds, who pays, which power sources respond, and how fast grids can adapt.",
    commonGround: "Data-center electricity use is growing faster than overall electricity demand, with AI a major driver. The global share remains limited, but concentrated projects can create significant local challenges for grids, costs, water, and generation.",
    accent: "green",
    readTime: "7 min read",
    lastReviewed: "August 15, 2026",
    documented: [
      {
        title: "Data centers used about 1.5% of global electricity in 2024.",
        text: "The International Energy Agency estimates roughly 415 terawatt-hours of data-center electricity consumption in 2024 and projects around 945 TWh by 2030 in its base case.",
        sources: ["ai-iea-demand"],
      },
      {
        title: "Demand accelerated in 2025.",
        text: "The IEA reports that global data-center electricity use grew 17% in 2025, while electricity use at AI-focused facilities rose even faster.",
        sources: ["ai-iea-2026"],
      },
      {
        title: "New demand will be met by a mix of power sources.",
        text: "IEA projections have renewables meeting nearly half of added data-center demand through 2030, with natural gas, coal, and later nuclear power also contributing.",
        sources: ["ai-iea-supply"],
      },
    ],
    consensus: [
      {
        title: "Location matters as much as the global total.",
        text: "Large facilities are geographically concentrated, so local grid constraints and generation choices can be substantial even when data centers remain a modest share of global demand. In the U.S., Lawrence Berkeley National Laboratory estimates data centers used 4.4% of electricity in 2023 and could reach 6.7–12% by 2028.",
        sources: ["ai-iea-demand", "ai-doe", "ai-lbnl"],
      },
      {
        title: "Efficiency alone may not reduce total consumption.",
        text: "Power use per AI task is falling rapidly, but expanding adoption and more energy-intensive uses can outweigh those savings in aggregate.",
        sources: ["ai-iea-2026"],
      },
    ],
    uncertainties: [
      {
        title: "How closely will projections match actual deployment?",
        text: "Demand depends on model efficiency, hardware, utilization, investment, grid queues, supply chains, and how quickly AI use expands.",
        sources: ["ai-iea-demand", "ai-iea-2026", "ai-lbnl"],
      },
      {
        title: "Who will bear grid and generation costs?",
        text: "Rate design and utility regulation will determine whether infrastructure costs are absorbed by data-center operators, shared across customers, or offset by wider system benefits.",
        sources: ["ai-doe"],
      },
    ],
    perspectives: [
      {
        name: "Build power and compute together",
        thesis: "AI infrastructure is a strategic economic asset; regions should accelerate generation, transmission, and permitting so electricity constraints do not push investment elsewhere.",
        case: [
          "Compute capacity can support productivity, research, national security, and high-value investment.",
          "The durable answer to new demand is greater energy abundance rather than rationing promising uses.",
          "Large, creditworthy customers can help anchor investment in grids and new generation.",
        ],
        values: ["Innovation", "Abundance", "Competitiveness"],
        sources: ["ai-iea-demand", "ai-doe", "ai-eo-permitting"],
      },
      {
        name: "Make growth pay its full costs",
        thesis: "New data centers should proceed only with clear protections against higher household bills, dirtier generation, water stress, and infrastructure costs shifted to the public.",
        case: [
          "A project can impose local costs even when its global footprint appears modest.",
          "Contracts and rate structures should place new infrastructure risk on the companies creating demand.",
          "Clean-energy and water commitments should be measurable in the places and hours where consumption occurs.",
        ],
        values: ["Accountability", "Affordability", "Environmental stewardship"],
        sources: ["ai-iea-supply", "ai-doe"],
      },
      {
        name: "Use flexibility before adding supply",
        thesis: "Efficiency, flexible computing schedules, better siting, and existing grid capacity should be exhausted before committing customers to long-lived generation and transmission.",
        case: [
          "Some computing loads can shift across hours or locations more readily than traditional industrial demand.",
          "Fast-changing hardware and demand forecasts increase the risk of overbuilding durable infrastructure.",
          "Transparent grid queues and performance incentives can reward operators that reduce system peaks.",
        ],
        values: ["Efficiency", "Optionality", "System reliability"],
        sources: ["ai-iea-2026", "ai-doe"],
      },
    ],
    drivers: [
      { name: "Forecasts", explanation: "Small differences in adoption and efficiency assumptions produce very different infrastructure needs." },
      { name: "Who pays", explanation: "The same project looks different depending on whether costs and risks fall on operators, utilities, or ratepayers." },
      { name: "Time horizon", explanation: "Near-term grid constraints and long-term economic benefits are weighed differently." },
      { name: "System boundary", explanation: "Global electricity shares can look modest while local grid, water, and emissions effects are concentrated." },
    ],
    resolutionConditions: [
      "Facility-level reporting of electricity, water, emissions, flexibility, and forecast-versus-actual demand.",
      "Transparent utility rate cases showing who pays for dedicated and shared infrastructure.",
      "Real-world demonstrations of flexible AI workloads and clean, reliable 24/7 power procurement.",
    ],
    sources: [
      { id: "ai-iea-demand", title: "Energy demand from AI", publisher: "International Energy Agency", url: "https://www.iea.org/reports/energy-and-ai/energy-demand-from-ai", type: "Independent research", published: "April 10, 2025" },
      { id: "ai-iea-supply", title: "Energy supply for AI", publisher: "International Energy Agency", url: "https://www.iea.org/reports/energy-and-ai/energy-supply-for-ai", type: "Independent research", published: "April 10, 2025" },
      { id: "ai-iea-2026", title: "Data centre electricity use surged in 2025", publisher: "International Energy Agency", url: "https://www.iea.org/news/data-centre-electricity-use-surged-in-2025-even-with-tightening-bottlenecks-driving-a-scramble-for-solutions", type: "Independent research", published: "April 16, 2026" },
      { id: "ai-lbnl", title: "2024 United States Data Center Energy Usage Report", publisher: "Lawrence Berkeley National Laboratory", url: "https://eta-publications.lbl.gov/sites/default/files/2024-12/lbnl-2024-united-states-data-center-energy-usage-report_1.pdf", type: "Government analysis", published: "December 2024" },
      { id: "ai-eo-permitting", title: "Executive Order: Accelerating Federal Permitting of Data Center Infrastructure", publisher: "Executive Office of the President, Federal Register", url: "https://www.federalregister.gov/documents/2025/07/28/2025-14212/accelerating-federal-permitting-of-data-center-infrastructure", type: "Primary source", published: "July 28, 2025" },
      { id: "ai-doe", title: "DOE Releases New Report Evaluating Increase in Electricity Demand from Data Centers", publisher: "U.S. Department of Energy", url: "https://www.energy.gov/articles/doe-releases-new-report-evaluating-increase-electricity-demand-data-centers", type: "Government analysis", published: "December 20, 2024" },
    ],
  },
];

export function getDossier(slug: string) {
  return dossiers.find((dossier) => dossier.slug === slug);
}
