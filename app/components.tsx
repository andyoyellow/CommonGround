import Link from "next/link";
import { getDossier } from "./data";

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  return (
    <header className={`site-header shell ${dark ? "header-dark" : ""}`}>
      <Link className="wordmark" href="/" aria-label="Common Ground home">
        <span className="mark" aria-hidden="true">CG</span>
        <span>Common Ground</span>
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/#debates">Debates</Link>
        <Link href="/methodology">Our method</Link>
      </nav>
    </header>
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
          <Link href="/methodology">Our methodology</Link>
        </div>
        <div>
          <span className="footer-label">Editorial note</span>
          <p>We do not decide who is right. We clarify what is known, what remains open, and why people disagree.</p>
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>Common Ground prototype · 2026</span>
        <span>Corrections: editorial@commonground.news</span>
      </div>
    </footer>
  );
}

export function SourceRefs({ ids, slug }: { ids: string[]; slug: string }) {
  const dossier = getDossier(slug);
  return (
    <span className="source-refs" aria-label={`Sources ${ids.join(", ")}`}>
      {ids.map((id) => {
        const sourceNumber = (dossier?.sources.findIndex((source) => source.id === id) ?? 0) + 1;
        return <Link key={id} href={`/debates/${slug}#source-${id}`} aria-label={`Go to source ${sourceNumber}`}>{sourceNumber}</Link>;
      })}
    </span>
  );
}
