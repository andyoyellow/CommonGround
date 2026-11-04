import { SiteFooter, SiteHeader } from "./components";
import { dossiers } from "./data";
import HomeClient from "./HomeClient";
import { HomeNews } from "./LiveNews";
import Link from "next/link";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="content">
        <section className="hero shell" id="top">
          <div className="eyebrow">A civic guide to difficult questions</div>
          <h1>Start with what<br /> we <em>share.</em></h1>
          <p className="hero-copy">The news shows us where people clash. Common Ground maps the facts beneath the argument—and the honest reasons thoughtful people still disagree.</p>
          <a className="primary-link" href="#debates">Explore today’s debates <span aria-hidden="true">→</span></a>
          <div className="principle">
            <span className="principle-rule" aria-hidden="true" />
            <p><strong>No verdicts.</strong> Just the common record, the open questions, and every side’s strongest case.</p>
          </div>
        </section>

        <section className="debates-section" id="debates" aria-labelledby="debates-heading">
          <div className="shell">
            <div className="section-heading">
              <div>
                <span className="kicker">Current dossiers</span>
                <h2 id="debates-heading">Where the debate really begins</h2>
              </div>
              <p>Each guide is sourced, reviewed, and organized around claims—not political teams.</p>
            </div>

            <HomeClient dossiers={dossiers} />
          </div>
        </section>

        <HomeNews dossiers={dossiers.map(({ slug, shortTitle }) => ({ slug, shortTitle }))} />

        <section className="method-preview shell" id="method">
          <span className="kicker">A different starting point</span>
          <h2>Agreement is not the end of debate.<br />It is the place to begin one.</h2>
          <div className="method-steps">
            <div><span>01</span><h3>Establish the record</h3><p>Separate documented facts from consensus findings and unresolved claims.</p></div>
            <div><span>02</span><h3>Strengthen every side</h3><p>State each position as its thoughtful advocates would recognize it.</p></div>
            <div><span>03</span><h3>Reveal the real divide</h3><p>Show whether people differ on values, forecasts, definitions, or trust.</p></div>
          </div>
          <Link className="text-link" href="/methodology">Read our full methodology <span aria-hidden="true">→</span></Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
