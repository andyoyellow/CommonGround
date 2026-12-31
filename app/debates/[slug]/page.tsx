import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CORRECTIONS_EMAIL, feedbackEnabled } from "../../constants";
import { SiteFooter, SiteHeader, SourceRefs } from "../../components";
import { dossiers, formatDay, getDossier, lastChecked, openQuestion, type EvidenceItem } from "../../data";
import { ClockIcon, Cover, Mark } from "../../Art";
import { EvidenceLink } from "../../EvidenceLink";
import DriverExplorer from "../../DriverExplorer";
import FeedbackForm from "../../FeedbackForm";
import { DossierNews, NewsStrip } from "../../LiveNews";
import PerspectiveExplorer from "../../PerspectiveExplorer";
import { checkedDay } from "../../record";
import { ClaimFlag, RevisionBody } from "../../RecordChanges";
import { RecordStatus } from "../../RecordStatus";
import ReadingNav from "../../ReadingNav";
import ShareButton from "../../ShareButton";

export function generateStaticParams() {
  return dossiers.map((dossier) => ({ slug: dossier.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const dossier = getDossier(slug);
  if (!dossier) return {};
  const title = `${dossier.title} — Common Ground`;
  const description = dossier.commonGroundFlag ? dossier.question : dossier.commonGround;
  return {
    title,
    description,
    // The share image comes from ./opengraph-image.tsx, generated per dossier.
    openGraph: { title, description, type: "article" },
    twitter: { card: "summary_large_image", title, description },
  };
}

function EvidenceGroup({ title, note, items, tone, slug }: { title: string; note: string; items: EvidenceItem[]; tone: string; slug: string }) {
  return (
    <section className={`evidence-group ${tone}`}>
      <div className="evidence-heading">
        <span className="tier-dot" aria-hidden="true" />
        <div><h3>{title}</h3><p>{note}</p></div>
      </div>
      <div className="evidence-items">
        {items.map((item) => (
          <article key={item.id} id={`q-${item.id}`}>
            <h4>{item.title} <SourceRefs ids={item.sources} slug={slug} /></h4>
            <p>{item.text}</p>
            <ClaimFlag flag={item.flag} />
            <EvidenceLink slug={slug} item={item} />
          </article>
        ))}
      </div>
    </section>
  );
}

export default async function DossierPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dossier = getDossier(slug);
  if (!dossier) notFound();
  // Headlines count as new from the last automatic check, or the last review before those began.
  const since = lastChecked ? checkedDay(lastChecked) : dossier.lastReviewed;

  return (
    <>
    <SiteHeader />
    <main id="content" className="dossier-page">
      <nav className="shell dossier-breadcrumb" aria-label="Breadcrumb"><Link href="/#debates">All debates</Link><span aria-hidden="true">/</span><span aria-current="page">{dossier.category}</span></nav>

      <header className="dossier-hero shell">
        <div className="dossier-title-block">
          <span className="eyebrow">Dossier {dossier.number}</span>
          <h1>{dossier.question}</h1>
          <p>{dossier.deck}</p>
          <Link className="brief-link" href={`/debates/${slug}/briefing/`}><ClockIcon />60-second briefing</Link>
          <Link className="discuss-link" href={`/debates/${slug}/discuss/`}>Discussion guide →</Link>
        </div>
        <Cover slug={dossier.slug} />
        <div className="dossier-meta"><span>{dossier.readTime}</span><RecordStatus lastChecked={lastChecked} lastChanged={dossier.revisions[0].date} lastReviewed={dossier.lastReviewed} /><a href="#revisions">What changed</a><a href="#sources">{dossier.sources.length} sources</a><ShareButton title={dossier.title} /></div>
      </header>

      <section className="shared-banner">
        <div className="shell shared-inner">
          <div><Mark light /><span className="kicker">The common record</span></div>
          <div className="shared-text">
            <p>{dossier.commonGround}{dossier.commonGroundSources && <SourceRefs ids={dossier.commonGroundSources} slug={dossier.slug} />}</p>
            <ClaimFlag flag={dossier.commonGroundFlag} />
          </div>
        </div>
      </section>

      <ReadingNav />

      <NewsStrip slug={dossier.slug} since={since} />

      <section className="dossier-section shell" id="record">
        <div className="section-intro">
          <span className="section-number">01</span>
          <div><span className="kicker">First, establish the record</span><h2>What the evidence shows</h2></div>
          <p>These tiers distinguish direct documentation, broad expert interpretation, and questions the evidence cannot yet settle.</p>
        </div>
        <div className="evidence-stack">
          <EvidenceGroup title="Documented" note="Directly supported by law, measurement, or an authoritative record." items={dossier.documented} tone="documented" slug={dossier.slug} />
          <EvidenceGroup title="Broadly supported" note="A synthesis supported across multiple credible sources, with stated limits." items={dossier.consensus} tone="supported" slug={dossier.slug} />
          <EvidenceGroup title="Still unresolved" note="An important question that current evidence or law does not settle." items={dossier.uncertainties} tone="unresolved" slug={dossier.slug} />
        </div>
      </section>

      <section className="perspective-section" id="perspectives">
        <div className="shell">
          <div className="section-intro light">
            <span className="section-number">02</span>
            <div><span className="kicker">Where views diverge</span><h2>Each side’s strongest case</h2></div>
            <p>These positions can overlap. You may recognize parts of your own view in more than one.</p>
          </div>
          <PerspectiveExplorer perspectives={dossier.perspectives} refs={dossier.perspectives.map((perspective) => <SourceRefs key={perspective.name} ids={perspective.sources} slug={dossier.slug} />)} />
        </div>
      </section>

      <section className="dossier-section shell" id="divides">
        <div className="section-intro">
          <span className="section-number">03</span>
          <div><span className="kicker">Beneath the talking points</span><h2>Why the disagreement persists</h2></div>
          <p>Facts matter, but many durable debates turn on different values, definitions, forecasts, and levels of institutional trust.</p>
        </div>
        <DriverExplorer
          positions={dossier.perspectives.map((perspective) => perspective.name)}
          drivers={dossier.drivers.map(({ name, explanation, stances, questions }) => ({
            name, explanation, stances,
            questions: questions.map((id) => openQuestion(dossier, id)).filter((question) => question !== null),
          }))}
        />
      </section>

      <section className="resolution-section">
        <div className="shell resolution-grid">
          <div><span className="kicker">What would move the debate?</span><h2>Evidence worth watching</h2><p>Not every disagreement can be measured away. These developments would narrow important factual uncertainties.</p></div>
          <ol>{dossier.resolutionConditions.map((condition, index) => <li key={condition} id={`watch-${index + 1}`}>{condition}</li>)}</ol>
        </div>
      </section>

      <DossierNews slug={dossier.slug} since={since} checked={lastChecked !== null} questions={[...dossier.uncertainties.map((item) => item.id), ...dossier.resolutionConditions.map((_, index) => `watch-${index + 1}`)].map((id) => openQuestion(dossier, id)).filter((question) => question !== null)} />

      <section className="dossier-section shell revisions-section" id="revisions">
        <div className="section-intro">
          <span className="section-number">Log</span>
          <div><span className="kicker">How the record has changed</span><h2>What changed</h2></div>
          <p>Each entry explains when and why the record changed. For recent headlines, see <a href="#latest">Latest developments</a>.</p>
        </div>
        <ol className="revision-log">
          {dossier.revisions.map((revision) => (
            <li key={revision.id ?? revision.date + revision.summary}>
              <time dateTime={revision.date}>{formatDay(revision.date)}</time>
              <div>
                <RevisionBody revision={revision} />
              </div>
            </li>
          ))}
        </ol>
        <p className="revision-follow">Follow changes to every dossier: <Link href="/updates/">all record updates</Link> · <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/updates.xml`}>RSS feed</a></p>
      </section>

      <section className="sources-section shell" id="sources">
        <div className="sources-title"><span className="kicker">Sources & review</span><h2>Follow the evidence</h2><p>Every evidence-bearing statement above links back here. External sources open in a new tab.</p></div>
        <div className="source-list">
          {dossier.sources.map((source, index) => (
            <a id={`source-${source.id}`} key={source.id} href={source.url} target="_blank" rel="noopener noreferrer">
              <span className="source-count">{String(index + 1).padStart(2, "0")}</span>
              <div><span className="source-type">{source.type}</span><h3>{source.title}</h3><p>{source.publisher} · {source.published}</p></div>
              <span className="external" aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </div>
        <div className="feedback-block" id="feedback">
          <div>
            <span className="kicker">Editorial review</span>
            <h3>{feedbackEnabled ? "See something missing or wrong?" : "How we update this guide"}</h3>
            <p>This dossier was last reviewed on {dossier.lastReviewed}. The “Latest developments” headlines update automatically and are not reviewed claims. We revise claims when stronger evidence or legal developments change the record, and log every change above.{CORRECTIONS_EMAIL && <> You can also write to <a href={`mailto:${CORRECTIONS_EMAIL}`}>{CORRECTIONS_EMAIL}</a>.</>}</p>
          </div>
          {feedbackEnabled ? <FeedbackForm dossier={dossier.title} /> : (
            <p>See <a href="#revisions">what changed in this guide</a> or read <Link href="/methodology/">how we evaluate sources</Link>.</p>
          )}
        </div>
      </section>

      <nav className="next-debate shell" aria-label="Continue reading">
        <span>Continue exploring</span>
        {dossiers.filter((item) => item.slug !== dossier.slug).slice(0, 2).map((item) => <Link key={item.slug} href={`/debates/${item.slug}`}>{item.shortTitle} <span aria-hidden="true">→</span></Link>)}
      </nav>
    </main>
    <SiteFooter />
    </>
  );
}
