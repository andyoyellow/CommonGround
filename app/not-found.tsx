import Link from "next/link";
import { SiteFooter, SiteHeader } from "./components";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="content" className="not-found shell">
        <span className="eyebrow">Page not found</span>
        <h1>We couldn’t find<br /> that <em>page.</em></h1>
        <p>It may have moved, or the link may be mistyped. The current dossiers are a good place to start.</p>
        <Link className="primary-link" href="/#debates">Browse the dossiers <span aria-hidden="true">→</span></Link>
      </main>
      <SiteFooter />
    </>
  );
}
