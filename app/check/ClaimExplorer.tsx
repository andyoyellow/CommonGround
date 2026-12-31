"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Arrow, Cover, ShareIcon } from "../Art";
import type { EvidenceItem } from "../data";
import { formatDay } from "../record";
import { examples, matchClaim, reading, withoutLinks, type Guide } from "./match";

type Match = ReturnType<typeof matchClaim>[number];

function Citation({ item, guide }: { item: EvidenceItem; guide: Guide }) {
  return (
    <div className="claim-citations">
      <div>
        {item.sources.map(id => {
          const s = guide.sources.find(source => source.id === id);
          return s && <a key={id} href={s.url} target="_blank" rel="noopener noreferrer" title={s.title}>
            {s.publisher}<span aria-hidden="true"> ↗</span><span className="sr-only">, {s.title} (opens in a new tab)</span>
          </a>;
        })}
      </div>
      <Link prefetch={false} href={`/debates/${guide.slug}/evidence/${item.id}/`}><ShareIcon /> Evidence card<span className="sr-only"> for {item.title}</span></Link>
    </div>
  );
}

function Evidence({ guide, issue }: { guide: Guide; issue: Match["issues"][number] }) {
  const { facts, driver, question } = reading(guide, issue);
  const base = `/debates/${guide.slug}/`;
  return (
    <div className="claim-reading">
      <aside className="claim-test">
        <span className="kicker">What to check in the original story</span>
        <p>{issue.check}</p>
      </aside>
      <section>
        <h3><span>01</span>What’s known</h3>
        <div>
          {facts.map(({ item, label }) => (
            <article key={item.id}>
              <span className="kicker">{label}</span>
              <p>{item.text}</p>
              <Citation item={item} guide={guide} />
            </article>
          ))}
          {!facts.length && <p>There are no current findings to show for this question. <Link href={base + "#record"}>Check the full record</Link>.</p>}
        </div>
      </section>
      <section>
        <h3><span>02</span>What’s disputed</h3>
        <div>
          {driver ? <>
            <p>{driver.explanation}</p>
            <dl>{driver.stances.map((stance, i) => (
              <div key={guide.positions[i]}>
                <dt>{guide.positions[i]}</dt>
                <dd>{stance}</dd>
              </div>
            ))}</dl>
          </> : <p>Read the full positions to see where views differ.</p>}
          <Link className="text-link" href={base + "#perspectives"}>Compare the arguments <Arrow /></Link>
        </div>
      </section>
      <section>
        <h3><span>03</span>Still unresolved</h3>
        <div>
          {question ? <>
            <h4>{question.title}</h4>
            <p>{question.text}</p>
            <Citation item={question} guide={guide} />
          </> : <Link className="text-link" href={base + "#record"}>Read the latest record <Arrow /></Link>}
        </div>
      </section>
      <div className="claim-more">
        <Link href={base + "briefing/"}>Read the 60-second briefing <Arrow /></Link>
        <Link href={base + "discuss/"}>Discussion guide <Arrow /></Link>
        <Link href={base}>Explore the full debate <Arrow /></Link>
      </div>
    </div>
  );
}

export default function ClaimExplorer({ guides }: { guides: Guide[] }) {
  const [draft, setDraft] = useState("");
  const [matches, setMatches] = useState<Match[]>();
  const [selected, setSelected] = useState<Match>();
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const issue = selected?.issues[index];

  function show(match?: Match, at = 0) {
    setSelected(match);
    setIndex(at);
    requestAnimationFrame(() => {
      result.current?.focus({ preventScroll: true });
      result.current?.scrollIntoView({ block: "start" });
    });
  }

  function explore(text: string) {
    if (!text.trim()) return input.current?.focus();
    const found = matchClaim(text, guides);
    setDraft(text);
    setMatches(found);
    show(found.length === 1 ? found[0] : undefined);
  }

  function change(value: string) {
    setDraft(value);
    setMatches(undefined);
    setSelected(undefined);
  }

  function edit(clear = false) {
    if (clear) change("");
    input.current?.focus({ preventScroll: true });
    input.current?.scrollIntoView({ block: "center" });
  }

  return (
    <>
      <div className="claim-intro">
        <div className="shell">
          <span className="kicker">Check a claim</span>
          <h1>Behind the <em>headline.</em></h1>
          <p>Find related evidence on U.S. immigration, teens and social media, or AI and energy. We match topics by keyword and don’t give a true-or-false verdict.</p>
          <form onSubmit={e => { e.preventDefault(); explore(draft); }}>
            <label htmlFor="claim" className="sr-only">Headline or claim</label>
            <textarea ref={input} id="claim" value={draft} aria-describedby="claim-privacy"
              placeholder="Paste a headline or type a claim…" rows={3} maxLength={2000} spellCheck={false} autoComplete="off"
              onChange={e => change(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  explore(draft);
                }
              }} />
            <div className="claim-actions">
              <span id="claim-privacy">
                <svg width="15" height="16" viewBox="0 0 20 22" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <rect x="3" y="9" width="14" height="11" rx="2"/><path d="M6 9V6a4 4 0 0 1 8 0v3M10 13v3"/>
                </svg>
                Your text stays on this device
              </span>
              {draft && <button type="button" onClick={() => edit(true)}>Clear</button>}
              <button type="submit" disabled={!draft.trim()}>Find evidence <Arrow /></button>
            </div>
          </form>
          <noscript>Enable JavaScript to match text privately on this device, or <Link href="/#debates">browse all debates</Link>.</noscript>
        </div>
      </div>
      <div className="claim-body shell">
        {matches && (
          <div className="claim-result">
            <h2 ref={result} tabIndex={-1}>
              {issue?.title ?? (selected ? "This guide covers part of your topic" :
                matches.length ? "Which debate did you mean?" :
                withoutLinks(draft) ? "No close match in our guides" : "Paste the headline itself")}
            </h2>
            {selected && <p className="claim-meta">{selected.guide.shortTitle} · Record updated {formatDay(selected.guide.date)}</p>}
            <p className="claim-scope">
              {issue ? "These sources cover the topic. They don’t verify the exact claim, numbers or event you entered." :
                selected ? "We couldn’t match this claim closely enough to a finding. Try naming the policy or effect you’re asking about, or read the related guide." :
                matches.length ? "Your text touches more than one topic. Choose one to examine at a time." :
                withoutLinks(draft) ? "This claim may fall outside our coverage. A missing match tells you nothing about whether it’s true. Try a more specific phrase or one of the examples below." :
                "We don’t open links. Copy the headline or a sentence from the article instead."}
            </p>
            {matches.length > 1 && <div className="claim-options">
              {matches.map(match => <button key={match.guide.slug} aria-pressed={selected === match} onClick={() => show(match)}>{match.guide.shortTitle}</button>)}
            </div>}
            {selected && selected.issues.length > 1 && <div className="claim-options">
              {selected.issues.map((option, i) => <button key={option.title} aria-pressed={index === i} onClick={() => show(selected, i)}>{option.title}</button>)}
            </div>}
            {selected && (issue ? <Evidence guide={selected.guide} issue={issue} /> :
              <Link className="text-link" href={`/debates/${selected.guide.slug}/`}>Read the related guide <Arrow /></Link>)}
            <div className="claim-retry">
              <button onClick={() => edit()}>Edit claim</button>
              <button onClick={() => edit(true)}>Try another claim <Arrow /></button>
            </div>
          </div>
        )}
        {!issue && (
          <section className="claim-examples">
            <h2>Try an example</h2>
            <div>
              {guides.filter(g => examples[g.slug]).map(guide => (
                <button onClick={() => explore(examples[guide.slug])} key={guide.slug}>
                  <Cover slug={guide.slug} />
                  <span>{examples[guide.slug]}</span><Arrow />
                </button>
              ))}
            </div>
          </section>
        )}
        <aside className="claim-method">
          <h2>How matching works</h2>
          <p>We look for keywords in English across our guides to U.S. immigration enforcement, youth social media and AI energy use. You’ll see related findings, sources and different views. We don’t search the web or rate a claim as true or false. <Link href="/methodology/#matching">Our method</Link></p>
        </aside>
      </div>
    </>
  );
}
