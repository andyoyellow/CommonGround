import { Cover } from "../Art";
import Link from "next/link";
import { feedbackEnabled } from "../constants";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "../components";
import { dossiers, formatDay } from "../data";
import FeedbackForm from "../FeedbackForm";
import { RevisionBody } from "../RecordChanges";

export const metadata: Metadata = {
  title: "Record updates — Common Ground",
  description: "Every dated change to the reviewed record of each Common Ground dossier.",
};

export default function UpdatesPage() {
  const entries = dossiers
    .flatMap((dossier) => dossier.revisions.map((revision) => ({ dossier, revision })))
    .sort((a, b) => b.revision.date.localeCompare(a.revision.date));
  const feed = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/updates.xml`;

  return (
    <>
      <SiteHeader />
      <main id="content" className="updates-page shell">
        <header className="updates-hero">
          <span className="eyebrow">Record updates</span>
          <h1>How the record <em>has changed</em></h1>
          <p>This log tracks changes to the facts in each dossier. For recent headlines, see <Link href="/#latest">Latest news</Link>. Follow revisions with the <a href={feed}>RSS feed</a>.</p>
        </header>
        <ol className="revision-log updates-log">
          {entries.map(({ dossier, revision }) => (
            <li key={dossier.slug + (revision.id ?? revision.date + revision.summary)}>
              <div className="revision-date"><time dateTime={revision.date}>{formatDay(revision.date)}</time><Cover slug={dossier.slug} /></div>
              <div>
                <Link className="home-news-topic" href={`/debates/${dossier.slug}#revisions`}>{dossier.shortTitle}</Link>
                <RevisionBody revision={revision} />
              </div>
            </li>
          ))}
        </ol>
        {feedbackEnabled && (
          <section className="feedback-block" id="feedback">
            <div>
              <span className="kicker">Suggest a topic</span>
              <h3>What should we map next?</h3>
              <p>Tell us a contested question you’d like to see a dossier on, or a perspective or source we have missed.</p>
            </div>
            <FeedbackForm />
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
