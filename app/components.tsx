import Link from "next/link";
import { getDossier } from "./data";
import { Mark } from "./Art";
import Navigation from "./Navigation";
import SourcePopover from "./SourcePopover";

import { CORRECTIONS_EMAIL, feedbackEnabled } from "./constants";

export function SiteHeader() {
  return (
    <>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="site-header">
        <div className="shell">
          <Link className="wordmark" href="/" aria-label="Common Ground home">
            <Mark />
            <span>Common Ground</span>
          </Link>
          <Navigation />
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-grid">
        <div>
          <Link className="wordmark footer-mark" href="/">
            <Mark light />
            <span>Common Ground</span>
          </Link>
          <p>Start with what we share. Explore where we differ.</p>
        </div>
        <div>
          <span className="footer-label">Explore</span>
          <Link href="/#debates">Current debates</Link>
          <Link href="/check/">Check a claim</Link>
          <Link href="/#latest">Latest developments</Link>
          <Link href="/methodology">Our methodology</Link>
          <Link href="/updates/">Record updates</Link>
          <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/updates.xml`}>RSS feed</a>
        </div>
        <div>
          <span className="footer-label">Editorial note</span>
          <p>We link claims to sources, flag uncertainty and explain the strongest arguments for each position.</p>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>Common Ground · A civic guide by Beauty of Commons</span>
        {CORRECTIONS_EMAIL ? (
          <span>Corrections: <a href={`mailto:${CORRECTIONS_EMAIL}`}>{CORRECTIONS_EMAIL}</a></span>
        ) : feedbackEnabled && <Link href="/updates/#feedback">Send feedback</Link>}
      </div>
    </footer>
  );
}

export function SourceRefs({ ids, slug, dossierPath }: { ids: string[]; slug: string; dossierPath?: string }) {
  const sources = getDossier(slug)?.sources ?? [];
  return (
    <span className="source-refs">
      {ids.map((id) => {
        const index = sources.findIndex((source) => source.id === id);
        if (index < 0) return null;
        return <SourcePopover key={id} source={sources[index]} dossierPath={dossierPath} number={index + 1} />;
      })}
    </span>
  );
}
