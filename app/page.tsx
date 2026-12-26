import { Arrow, Light } from "./Art";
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
            <Light />
            <div className="hero-type">
              <div className="eyebrow">A civic guide to difficult questions</div>
              <h1>Start with what<br /> we <em>share.</em></h1>
              <p className="hero-copy">Explore the facts, the open questions, and why thoughtful people still disagree.</p>
              <a className="primary-link" href="#debates">Explore debates <Arrow down /></a>
            </div>
          </div>
        </section>

        <section className="debates-section shell" id="debates" aria-labelledby="debates-heading">
          <HomeClient dossiers={dossiers} />
        </section>

        <HomeNews dossiers={dossiers.map(({ slug, shortTitle }) => ({ slug, shortTitle }))} />

        <section className="method-preview shell" id="method">
          <span className="kicker">Our method</span>
          <h2>Where do we agree?<br /><em>Where do we differ?</em></h2>
          <div className="method-steps">
            <div><span>01</span><h3>Establish the record</h3><p>Separate documented facts from consensus findings and unresolved claims.</p></div>
            <div><span>02</span><h3>Strengthen every side</h3><p>State each position as its thoughtful advocates would recognize it.</p></div>
            <div><span>03</span><h3>Reveal the real divide</h3><p>Show whether people differ on values, forecasts, definitions, or trust.</p></div>
          </div>
          <Link className="text-link" href="/methodology">Read our full methodology <Arrow /></Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
