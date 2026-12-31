import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cover } from "../../../Art";
import { SiteFooter, SiteHeader } from "../../../components";
import { dossiers, getDossier, formatDay } from "../../../data";
import { briefingItems } from "../../../evidence";
import { absolute } from "../../../site";
import ShareButton from "../../../ShareButton";
import PrintButton from "./PrintButton";
import "./discuss.css";

// Only the prompts are authored here. Evidence, positions and uncertainties
// come from the same dated record as the briefing.
const prompts: Record<string, { driver: string; fact: string; ask: string }> = {
  "immigration-enforcement-due-process": {
    driver: "Cost of error", fact: "expedited-removal",
    ask: "If a second review could catch a mistake but would delay a decision, when would you require it?",
  },
  "youth-social-media-restrictions": {
    driver: "Evidence threshold", fact: "benefits-and-harms",
    ask: "What would you need to know before setting a minimum age for social media? What would you do in the meantime?",
  },
  "ai-data-centers-energy-demand": {
    driver: "Who pays", fact: "demand-growth-2025",
    ask: "A new data center needs a bigger power grid. If the company leaves early, who should pay the remaining bill?",
  },
};
type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return dossiers.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = getDossier(slug);
  if (!d) return {};
  const title = `Discuss ${d.shortTitle} — Common Ground`;
  const description = prompts[slug]?.ask ?? d.question;
  const images = [absolute(`debates/${slug}/opengraph-image`)];
  return { title, description, openGraph: { title, description, images }, twitter: { card: "summary_large_image", title, description, images } };
}

export default async function Discussion({ params }: Props) {
  const { slug } = await params;
  const d = getDossier(slug);
  if (!d) notFound();
  const full = `/debates/${slug}/`;
  const prompt = prompts[slug];
  const driver = d.drivers.find(item => item.name === prompt?.driver) ?? d.drivers[0];
  const { facts, question } = briefingItems(d);
  const fact = facts.find(item => item.id === prompt?.fact) ?? facts[0];
  const sources = d.sources.filter(source => fact?.sources.includes(source.id));
  return (
    <>
      <SiteHeader />
      <main id="content" className="discussion shell">
        <nav className="brief-tools" aria-label="Discussion guide">
          <Link href={full + "briefing/"}>← Briefing</Link>
          <PrintButton />
          <ShareButton label="Share guide" title={d.shortTitle + " discussion guide"} />
        </nav>
        <header>
          <div>
            <span className="kicker">Discussion guide · {d.shortTitle}</span>
            <h1>{prompt?.ask ?? d.question}</h1>
            <p>Take turns. Before you answer, try putting the last person’s point in your own words. Ask if you got it right.</p>
          </div>
          <Cover slug={slug} />
        </header>
        <section>
          <h2>Start with a fact</h2>
          {fact ? <div>
            <p>{fact.brief ?? fact.text}</p>
            <div className="discussion-sources">{sources.map(s => <a key={s.id} href={s.url}>{s.publisher} ↗</a>)}</div>
            <Link href={full + "#q-" + fact.id}>See the full finding →</Link>
          </div> : <Link href={full + "#record"}>Check the current record before you begin →</Link>}
        </section>
        <section>
          <h2>Try another view</h2>
          <div>
            <p>Which argument do you find hardest to accept? Make the best case you can for it.</p>
            <ol>{driver.stances.map((stance, i) =>
              <li key={d.perspectives[i].name}>
                <Link href={full + "#position-" + String.fromCharCode(97 + i)}>{d.perspectives[i].name}</Link>
                <p>{stance}</p>
              </li>)}</ol>
          </div>
        </section>
        <section>
          <h2>Where do you agree?</h2>
          <div>
            <p>Name one thing you agree on and one piece of evidence that could change your mind.</p>
            {question && <Link href={full + "#q-" + question.id}>Still open · {question.title} →</Link>}
          </div>
        </section>
        <footer>
          <span>Record updated {formatDay(d.revisions[0].date)}</span>
          <Link href={full + "#sources"}>Read all {d.sources.length} sources →</Link>
          <span className="print-address">{absolute(full.slice(1))}</span>
        </footer>
      </main>
      <SiteFooter />
    </>
  );
}
