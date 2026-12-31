import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "../components";
import { dossiers } from "../data";
import ClaimExplorer from "./ClaimExplorer";
import "./check.css";

export const metadata: Metadata = {
  title: "Check a claim — Common Ground",
  description: "Paste a headline or claim to explore related evidence, competing views and open questions in Common Ground’s debate guides.",
};

export default function CheckPage() {
  const guides = dossiers.map(d => ({
    slug: d.slug, shortTitle: d.shortTitle, date: d.revisions[0].date,
    documented: d.documented, consensus: d.consensus, uncertainties: d.uncertainties,
    drivers: d.drivers, positions: d.perspectives.map(p => p.name), sources: d.sources,
  }));
  return (
    <>
      <SiteHeader />
      <main id="content" className="claim-page">
        <ClaimExplorer guides={guides} />
      </main>
      <SiteFooter />
    </>
  );
}
