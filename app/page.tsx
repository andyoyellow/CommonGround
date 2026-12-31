import { Arrow, BookArt } from "./Art";
import { SiteFooter, SiteHeader } from "./components";
import { dossiers } from "./data";
import HomeClient from "./HomeClient";
import { HomeNews } from "./LiveNews";
import Link from "next/link";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="home" id="content">
        <section className="hero" id="top">
          <div className="shell">
            <div className="hero-type">
              <div className="eyebrow">Public debates, explained</div>
              <h1>Shared facts.<br /><em>Different views.</em></h1>
              <p className="hero-copy">Start with a 60-second briefing. Check the sources, compare the arguments and see what’s still unknown.</p>
              <div className="hero-actions">
                <a className="primary-link" href="#debates">Explore debates <Arrow down /></a>
                <Link className="hero-check" href="/check/">Check a claim <Arrow /></Link>
              </div>
            </div>
            <BookArt />
          </div>
        </section>

        <section className="debates-section shell" id="debates" aria-labelledby="debates-heading">
          <HomeClient dossiers={dossiers.map(d => ({
            slug: d.slug, title: d.title, shortTitle: d.shortTitle, category: d.category, question: d.question,
            readTime: d.readTime, sources: d.sources.length, updated: d.revisions[0].date,
            terms: [d.commonGround, ...d.documented.map(x => x.brief ?? ""), ...d.drivers.map(x => x.name), ...d.documented.map(x => x.title), ...d.uncertainties.map(x => x.title)].join(" "),
          }))} />
        </section>

        <HomeNews dossiers={dossiers.map(({ slug, shortTitle }) => ({ slug, shortTitle }))} />

        <section className="method-preview shell" id="method">
          <span className="kicker">Our method</span>
          <h2>Where do we agree?<br /><em>Where do we differ?</em></h2>
          <div className="method-steps">
            <div><span>01</span><h3>Check the sources</h3><p>Separate documented facts from consensus findings and unresolved claims.</p></div>
            <div><span>02</span><h3>Compare the arguments</h3><p>Read the case for each position and the risk its advocates most want to avoid.</p></div>
            <div><span>03</span><h3>Find the disagreement</h3><p>Show whether people differ on values, forecasts, definitions, or trust.</p></div>
          </div>
          <Link className="text-link" href="/methodology">Read our full methodology <Arrow /></Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
