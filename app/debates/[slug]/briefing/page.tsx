import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Arrow, ClockIcon, Cover } from "../../../Art";
import { SiteFooter, SiteHeader, SourceRefs } from "../../../components";
import { dossiers, getDossier, formatDay } from "../../../data";
import { briefingItems } from "../../../evidence";
import { EvidenceLink } from "../../../EvidenceLink";
import ShareButton from "../../../ShareButton";
import { absolute } from "../../../site";
import { covers } from "../../../covers";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return dossiers.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const dossier = getDossier(slug);
  if (!dossier) return {};
  const title = `${dossier.shortTitle} in 60 seconds — Common Ground`;
  const description = dossier.question;
  const images = [absolute(`art/${covers[slug] ?? "meeting"}.webp`)];
  return {
    title, description,
    openGraph: { title, description, images, url: absolute(`debates/${slug}/briefing/`) },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

function Count({ value }: { value: number }) {
  return (
    <span className="count-motif" aria-hidden="true">
      {Array.from({ length: value }, (_, i) => <span key={i} />)}
    </span>
  );
}

export default async function Briefing({ params }: Props) {
  const { slug } = await params;
  const dossier = getDossier(slug);
  if (!dossier) notFound();
  const { facts, question } = briefingItems(dossier);
  const full = `/debates/${slug}/`;
  const sourcePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + full;
  return (
    <>
      <SiteHeader />
      <main id="content" className="briefing shell">
        <nav className="brief-tools" aria-label="Briefing">
          <Link href="/#debates">← All debates</Link>
          <ShareButton title={`${dossier.shortTitle} in 60 seconds`} label="Share briefing" />
        </nav>
        <header className="brief-hero">
          <div>
            <span className="kicker"><ClockIcon />60-second briefing</span>
            <h1>{dossier.question}</h1>
            <Link href={full}>Full dossier · {dossier.readTime} <Arrow /></Link>
          </div>
          <Cover slug={slug} />
        </header>
        <section className="brief-row findings">
          <h2><Count value={facts.length} />What we know</h2>
          <div>
            {facts.map(item => (
              <article key={item.id}>
                <p>{item.brief ?? item.text} <SourceRefs slug={slug} ids={item.sources} dossierPath={sourcePath} /></p>
                <EvidenceLink slug={slug} item={item} />
              </article>
            ))}
            {!facts.length && <Link href={full + "#record"}>See the latest evidence and cautions</Link>}
          </div>
        </section>
        <section className="brief-row differences">
          <h2><Count value={2} />Where views differ</h2>
          <div>
            {dossier.briefing.disagreements.map(text => <p key={text}>{text}</p>)}
            <Link href={full + "#perspectives"}>Compare perspectives <Arrow /></Link>
          </div>
        </section>
        <section className="brief-row open-question">
          <h2><Count value={1} />Still open</h2>
          <div>
            {question ? (
              <>
                <p>{question.title}</p>
                <EvidenceLink slug={slug} item={question} />
              </>
            ) : <Link href={full + "#record"}>Check the latest record</Link>}
          </div>
        </section>
        <aside className="discussion-invite">
          <h2>Want to talk it through?</h2>
          <Link href={full + "discuss/"}>Open the printable discussion guide <Arrow /></Link>
        </aside>
        <div className="brief-end">
          <Link href={full + "#revisions"}>Record updated {formatDay(dossier.revisions[0].date)}</Link>
          <Link href={full}>Read the full dossier <Arrow /></Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
