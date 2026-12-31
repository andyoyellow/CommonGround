import recordConfig from "../../content/record/config.json";
import { BookArt } from "../Art";
import Link from "next/link";
import { feedbackEnabled } from "../constants";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "../components";
import { monitoredOutlets } from "../news";

export const metadata: Metadata = {
  title: "Our methodology — Common Ground",
  description: "How Common Ground distinguishes documented facts, broad support, uncertainty, and argument.",
  openGraph: { title: "Our methodology — Common Ground", description: "How we build a common record without pretending every question has a settled answer." },
};

const kindOrder = ["Public media", "Newsroom", "Independent newsroom", "Nonprofit newsroom", "Magazine", "Legal reporting", "Trade press", "Academic analysis", "Nonpartisan research", "Policy research", "Official record"];
const outletGroups = kindOrder
  .map((kind) => ({ kind, outlets: monitoredOutlets.filter((item) => item.kind === kind).map((item) => item.outlet) }))
  .filter((group) => group.outlets.length > 0);

const principles = [
  { number: "01", title: "Claims before camps", text: "We map the actual positions in a debate rather than forcing them into left, center, and right. Political association is context, not the organizing principle." },
  { number: "02", title: "Evidence with edges", text: "We state what a source supports and where its reach ends. Correlation is not labeled causation; a projection is not labeled an observed result." },
  { number: "03", title: "Strongest fair case", text: "Each perspective should be recognizable to thoughtful advocates. We avoid caricatures, loaded verbs, and unequal standards of proof." },
  { number: "04", title: "Uncertainty in public", text: "Open questions are part of the product, not an embarrassment to hide. We name what evidence could narrow them." },
];

export default function MethodologyPage() {
  return (
    <>
    <SiteHeader />
    <main id="content" className="method-page">
      <header className="hero method-hero">
        <div className="shell">
          <div>
          <span className="eyebrow">Our methodology</span>
          <h1>Neutrality is a<br /> <em>practice.</em></h1>
          <p className="hero-copy">We separate evidence from interpretation, present each argument fairly, and show where our confidence ends.</p>
          </div>
          <BookArt />
        </div>
      </header>

      <section className="method-thesis">
        <div className="shell">
          <span className="kicker">The central idea</span>
          <blockquote>People can share a factual record and still disagree—because facts do not choose our values, define acceptable risk, or predict the future for us.</blockquote>
        </div>
      </section>

      <section className="method-content shell">
        <div className="method-sidebar">
          <span>On this page</span>
          <a href="#tiers">Evidence tiers</a>
          <a href="#sources">Source selection</a>
          <a href="#perspectives">Perspective standard</a>
          <a href="#workflow">Review workflow</a>
          <a href="#matching">Claim matching</a>
          <a href="#monitoring">News monitoring</a>
        </div>
        <div className="method-main">
          <section id="tiers">
            <span className="section-number">01</span>
            <h2>Three evidence tiers</h2>
            <p className="lead">“Objective truth” is too often used as a stamp of authority. We use a visible ladder of confidence instead.</p>
            <div className="tier-explainers">
              <article className="documented"><span className="tier-dot" /><div><h3>Documented</h3><p>A claim directly established by a primary record, legal text, official measurement, or transparent dataset.</p></div></article>
              <article className="supported"><span className="tier-dot" /><div><h3>Broadly supported</h3><p>A synthesis consistent with multiple credible sources or expert review, stated with its limitations.</p></div></article>
              <article className="unresolved"><span className="tier-dot" /><div><h3>Still unresolved</h3><p>A consequential question for which evidence, law, definitions, or forecasts remain meaningfully contested.</p></div></article>
            </div>
          </section>

          <section id="sources">
            <span className="section-number">02</span>
            <h2>Source selection</h2>
            <p className="lead">We prefer sources closest to the claim and include synthesis only when it adds necessary context.</p>
            <ul className="standards-list">
              <li><strong>Primary records first:</strong> laws, court opinions, agency data, original studies, and direct institutional reports.</li>
              <li><strong>Credible synthesis second:</strong> consensus reports and transparent analysis from institutions with relevant expertise.</li>
              <li><strong>Traceability always:</strong> evidence-bearing claims carry visible citations that readers can inspect.</li>
              <li><strong>Recency with context:</strong> new evidence is dated and evaluated against the larger record rather than treated as automatically decisive.</li>
            </ul>
          </section>

          <section id="perspectives">
            <span className="section-number">03</span>
            <h2>The perspective standard</h2>
            <p className="lead">We organize positions around what they propose and why—not around who is presumed to hold them.</p>
            <div className="principle-grid">{principles.map((principle) => <article key={principle.number}><span>{principle.number}</span><h3>{principle.title}</h3><p>{principle.text}</p></article>)}</div>
          </section>

          <section id="workflow">
            <span className="section-number">04</span>
            <h2>How a guide is reviewed</h2>
            <p className="lead">{recordConfig.mode === "trial"
              ? "The record updater is in trial mode. Proposed changes stay separate from the public record. A revision date shows when a guide changed. The review date shows when someone last reviewed the whole guide."
              : "Editors write the dossiers. An automated system can publish factual updates without individual approval from an editor."}</p>
            <ol className="workflow-list">
              <li><span>Gather</span><p>Editors start with primary records and studies, then look for analysis that puts them in context.</p></li>
              <li><span>Structure</span><p>Editors link claims to sources, identify open questions, and make the strongest fair case for each position.</p></li>
              <li><span>Challenge</span><p>For an automated change, one AI agent proposes a revision with supporting passages. Software checks the passages against the sources, and a second agent tries to disprove the revision.</p></li>
              <li><span>Publish & revise</span><p>Each published revision appears in the dossier’s “What changed” log with a date. Automatic revisions carry a label and show the old text, new text, and evidence. You can follow the <Link href="/updates/">record updates</Link> feed.</p></li>
            </ol>
          </section>

          <section id="matching">
            <span className="section-number">05</span>
            <h2>What happens when you check a claim</h2>
            <p className="lead"><Link href="/check/">Check a claim</Link> matches English keywords in your browser. Your text stays on your device. The site neither opens links you paste nor sends your words to an AI service.</p>
            <p>A match points to related evidence. Opposite claims can lead to the same reading because they share a topic. Compare dates, places and populations before drawing conclusions. The results omit flagged findings. A missing match means the guides may have no relevant material.</p>
          </section>
          <section id="monitoring">
            <span className="section-number">06</span>
            <h2>How we monitor the news</h2>
            <p className="lead">We match headlines to each dossier automatically. A headline appearing in “Latest developments” does not change the factual record.</p>
            <ul className="standards-list">
              <li><strong>Selection:</strong> newsrooms with published standards, a corrections process, and named editors; research institutions that publish their methods and authors; and official records published by the government itself.</li>
              <li><strong>Range across the spectrum:</strong> we deliberately monitor outlets read and trusted by different audiences—public media alongside commercial newsrooms such as The Wall Street Journal, The Dispatch, and the Deseret News, and policy research from the American Enterprise Institute, the Cato Institute, and the Bipartisan Policy Center—plus specialist trade and legal press and primary federal sources, so no single outlet or worldview sets the agenda.</li>
              <li><strong>Not included:</strong> opinion and editorial sections, sponsored content, outlets without a public corrections process, and campaign or party sources. A newsroom is removed if it repeatedly publishes uncorrected factual errors.</li>
              <li><strong>Relevance:</strong> beyond keywords, each dossier has gates that keep its scope—for example, the AI-and-energy dossier only files stories with U.S. or policy context, and drops product launches and deal announcements.</li>
              <li><strong>Linked to open questions:</strong> when a headline speaks to one of a dossier’s open questions or “evidence worth watching”, we say which, using published rules. That is a pointer, not a judgment that the story settles anything.</li>
              <li><strong>Matching:</strong> headlines are filed under a dossier by transparent keyword rules. No single newsroom may fill more than two of a dossier’s reporting slots.</li>
              <li><strong>Freshness:</strong> open pages check for new headlines every ten minutes. Guides also request Federal Register updates. If a request fails, readers can still see the saved results.</li>
              {feedbackEnabled && <li><strong>Suggest a source:</strong> use the feedback form on any guide.</li>}
            </ul>
            <div className="outlet-groups">
              {outletGroups.map((group) => (
                <div key={group.kind}><h3>{group.kind}</h3><p>{group.outlets.join(" · ")}</p></div>
              ))}
            </div>
          </section>
        </div>
      </section>
      <section className="method-cta"><div className="shell"><span className="kicker">See the method at work</span><h2>Begin with a difficult question.</h2><Link href="/#debates">Explore current dossiers <span aria-hidden="true">→</span></Link></div></section>
    </main>
    <SiteFooter />
    </>
  );
}
