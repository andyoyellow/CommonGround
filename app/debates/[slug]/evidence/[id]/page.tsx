import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader, SiteFooter } from "../../../../components";
import { Cover, Mark, ClockIcon, Arrow } from "../../../../Art";
import CardActions from "../../../../CardActions";
import { ClaimFlag } from "../../../../RecordChanges";
import { getCard, evidenceParams, type CardParams } from "../../../../evidence";
import { formatDay } from "../../../../record";
import { absolute } from "../../../../site";

export function generateStaticParams() {
  return evidenceParams();
}

export async function generateMetadata({ params }: CardParams): Promise<Metadata> {
  const card = getCard(await params);
  if (!card) return {};
  const { path, item, dossier, tier } = card;
  const label = item.flag ? "May be out of date" : tier;
  const title = `${label} · ${item.title} — Common Ground`;
  const description = item.flag?.reason ?? item.text;
  const url = absolute(path.slice(1));
  const images = [{ url: url + "card.png", width: 1200, height: 630, alt: `${dossier.shortTitle} · ${label} · ${item.title}` }];
  return {
    title, description, alternates: { canonical: url },
    openGraph: { title, description, type: "article", url, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function EvidencePage({ params }: CardParams) {
  const card = getCard(await params);
  if (!card) notFound();
  const { path, dossier, item, tier, sources } = card;
  const full = `/debates/${dossier.slug}/`;
  const updated = formatDay(dossier.revisions[0].date);
  const publishers = [...new Set(sources.map(s => s.publisher))].join(" · ");
  const text = [`Common Ground — ${dossier.shortTitle}`, `${tier} · ${item.title}`, item.text,
    ...sources.map(s => `${s.publisher} — ${s.title}\n${s.url}`), `Record updated ${updated}`].join("\n\n");

  return (
    <>
      <SiteHeader />
      <main id="content" className="evidence-page shell">
        <nav className="brief-tools" aria-label="Related reading">
          <Link href={full + "#q-" + item.id}>← In the dossier</Link>
          <Link href={full + "briefing/"}><ClockIcon />60-second briefing</Link>
        </nav>
        <article className="evidence-sheet">
          <div className="sheet-copy">
            <div className="sheet-brand"><Mark light /> Common Ground</div>
            <Link className="sheet-topic" href={full}>{dossier.shortTitle}</Link>
            <div className="sheet-tier">{tier}</div>
            <ClaimFlag flag={item.flag} />
            <h1>{item.title}</h1>
            <p>{item.text}</p>
            <footer>
              <a href="#citations">{publishers}</a>
              <Link href={full + "#revisions"}>Record updated {updated}</Link>
            </footer>
          </div>
          <Cover slug={dossier.slug} />
        </article>
        {!item.flag && <CardActions title={tier + " · " + item.title} text={text}
          image={(process.env.NEXT_PUBLIC_BASE_PATH ?? "") + path + "card.png"} file={`common-ground-${item.id}.png`} />}
        <section className="sheet-sources" id="citations">
          <h2>{sources.length === 1 ? "Source" : "Sources"}</h2>
          {sources.map(source => (
            <a href={source.url} target="_blank" rel="noopener noreferrer" key={source.id}>
              <span>{source.title}<small>{source.publisher} · {source.published}</small></span>
              <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </section>
        <Link href={full} className="text-link">Read the full dossier <Arrow /></Link>
      </main>
      <SiteFooter />
    </>
  );
}
