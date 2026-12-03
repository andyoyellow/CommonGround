import Link from "next/link";
import { getDossier } from "./data";
import SourcePopover from "./SourcePopover";

import { CORRECTIONS_EMAIL } from "./constants";

export { CORRECTIONS_EMAIL };

export function SiteHeader() {
  return (
    <>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="site-header shell">
        <Link className="wordmark" href="/" aria-label="Common Ground home">
          <span className="mark" aria-hidden="true">CG</span>
          <span>Common Ground</span>
        </Link>
        <nav aria-label="Main navigation">
          <Link href="/#debates">Debates</Link>
          <Link className="nav-latest" href="/#latest">Latest</Link>
          <Link href="/methodology" aria-label="Our method"><span className="nav-long">Our method</span><span className="nav-short">Method</span></Link>
        </nav>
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
            <span className="mark" aria-hidden="true">CG</span>
            <span>Common Ground</span>
          </Link>
          <p>Start with what we share.</p>
        </div>
        <div>
          <span className="footer-label">Explore</span>
          <Link href="/#debates">Current debates</Link>
          <Link href="/#latest">Latest developments</Link>
          <Link href="/methodology">Our methodology</Link>
          <Link href="/updates/">Record updates</Link>
          <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/updates.xml`}>RSS feed</a>
        </div>
        <div>
          <span className="footer-label">Editorial note</span>
          <p>We do not decide who is right. We clarify what is known, what remains open, and why people disagree.</p>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>Common Ground prototype · 2026</span>
        <span>Corrections: <a href={`mailto:${CORRECTIONS_EMAIL}`}>{CORRECTIONS_EMAIL}</a></span>
      </div>
    </footer>
  );
}

export function SourceRefs({ ids, slug }: { ids: string[]; slug: string }) {
  const sources = getDossier(slug)?.sources ?? [];
  return (
    <span className="source-refs">
      {ids.map((id) => {
        const index = sources.findIndex((source) => source.id === id);
        if (index < 0) return null;
        return <SourcePopover key={id} source={sources[index]} number={index + 1} />;
      })}
    </span>
  );
}
