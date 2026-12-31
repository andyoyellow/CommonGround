# Common Ground · Design, product and engineering review

December 30, 2026 · Local candidate based on `922f103` and the existing unfinished claim explorer. Production was left unchanged.

## What a reader should be able to do

Someone in a group chat says a new data center will double the electricity bill. A useful first question is whether the number comes from a local utility decision or a forecast of worldwide power use. Common Ground can help readers make that distinction, check the original report and talk about who should bear the cost.

**Public debates, explained. Shared facts. Different views.** Keep the name. Give people a short, sourced way into a specific disagreement. The most valuable outcome is a reader who can identify a source, explain its limits and fairly describe a position they disagree with.

[Previous homepage](before.jpg) · [New homepage](desktop.jpg) · [Phone layout](mobile.jpg) · [Example claim result](claim.jpg)

## Comparative analysis

These comparisons use public product descriptions and methodology pages checked December 29–30. They describe the advertised experiences. No paid tiers, controlled performance comparison or reader interviews were part of this assessment.

| Reader’s question | Strong alternative | How Common Ground should compete |
| --- | --- | --- |
| Who covered this story and what might I be missing? | [Ground News](https://ground.news/about) groups coverage by event and adds bias, factuality and ownership information. It has a substantial breadth advantage. | Keep headlines separate from the reviewed record. Connect a new development to an unresolved question and preserve the history of actual revisions. |
| How do people across the political spectrum see this? | [AllSides](https://www.allsides.com/about) offers side-by-side coverage, multiple stances and dialogue tools. Showing different views alone is common. | Organize comparisons around a decision. A reader can compare errors, values, risks or time horizons without selecting a political identity. |
| Is a particular statement accurate? | [FactCheck.org](https://www.factcheck.org/our-process/) investigates individual statements and asks those making claims for evidence. | Respect that distinction. The private matcher finds related evidence and asks a topic-specific question. A keyword match can never establish the truth of an event or number. |
| How do the arguments fit together? | [Kialo Edu](https://www.kialo-edu.com/features) supports collaborative trees of claims, reasons and counterarguments. | Give a newcomer an edited starting point with a source, three positions and one open question. Keep live debate and moderation outside this product. |
| What can I read before work? | [The Flip Side](https://www.theflipside.io/) curates a weekday digest and periodic deeper coverage. | Offer a minute-long entry to a durable issue, then a shareable evidence card. The RSS feed is for revisions. |
| How can we discuss this constructively? | [Braver Angels](https://braverangels.org/attend-a-workshop/) offers facilitated sessions that help people find shared interests. | Make a small group’s first conversation possible without registration. Each printable guide asks people to restate another person’s view before responding. Facilitation remains a distinct skill. |

The closest strategic overlap is AllSides. Multiple perspectives are easy to promise. The harder test is whether a reader can take one contested sentence through a source, an explicit uncertainty and a respectful conversation. Common Ground covers three topics. The alternatives remain stronger for broad coverage, original fact-checking, collaborative argument mapping and facilitated events.

## Design decisions

| Finding | Change and rationale |
| --- | --- |
| The earlier glowing overlap was calm but abstract. Its invitation could describe several kinds of community project. | Retain plum, teal and editorial typography. Two people face each other over the same book and bridge. The mark reduces the scene to two pages and a sun. The masthead, favicon, illustration series, social preview and printable sheets carry the idea together. This proposed direction awaits reader feedback. |
| The homepage asked readers to interpret long summaries before choosing how much time to spend. | Lead with a concrete question, count of sources, date of the last change and two clear reading lengths. Keep the full evidence and comparison tools in the guide. |
| A claim search can look authoritative even when the input is unrelated. | Explain the three covered topics and keyword matching before typing. Separate ambiguous, partial, unsupported and URL-only searches. Give each of 14 matched questions a concrete check to make in the original story. |
| The short read ended before an actual conversation could begin. | Each topic now has a shareable discussion page, accessible from the briefing, guide and claim result. The printable page carries a record date, source attribution and the full guide address. |

The two portraits represent a conversation. They do not limit the product to two sides. Each guide continues to show three distinct policy positions. Test the imagery with people who may associate the colors with political groups.

## Engineering and editorial findings

| Priority | Finding and disposition |
| --- | --- |
| Blocking | The in-progress claim page imported a stylesheet that did not exist. Completed the layout, input handling, examples, no-script route and responsive result states. |
| High | The opening records lacked inline source links. Added citations, integrity checks and dated revisions. Flagged summaries no longer become social preview descriptions. |
| High | The original FTC link returned 404 and the advertising report was a poor citation for age checks. Restored the [advertising report](https://www.ftc.gov/reports/protecting-kids-stealth-advertising-digital-media-ftc-staff-perspective) and used the [FTC age verification announcement](https://www.ftc.gov/news-events/news/press-releases/2026/02/ftc-issues-coppa-policy-statement-incentivize-use-age-verification-technologies-protect-children) for that question. The energy title now attributes the [IEA supply projection](https://www.iea.org/reports/energy-and-ai/energy-supply-for-ai). These were targeted edits on December 29. All three full review dates remain August 15, 2026. |
| High | A failed or malformed news refresh could look current or replace good data. Added shape and URL checks, bounded waits, shared state, saved-headline status and a guard against replacing the public feed after a total source outage. Preserved the reader’s existing feed on a failed refresh. |
| Medium | Source checks counted blocked requests as successes. The tool now distinguishes resolved, unverified and broken URLs. Feed matching also screens for an enforcement or energy angle. This reduced the energy list from six to two reports in the observed run. It can miss relevant stories with sparse summaries. |
| Medium | Keyboard and pointer behavior differed on citations. Space, Enter, Escape, focus departure and pinning now work together. Source links respect the sticky navigation and a configured base path. |
| Medium | The server sent complete dossier objects to the home search. It now sends only listing and search fields. The earlier saved homepage HTML was 66,986 bytes and the final local export was 37,999 bytes, about 43% smaller. News snapshots differed. Page load time was not benchmarked. Small screens also get smaller WebP files. |

## Verification and remaining work

- The production build, ESLint, whitespace check and 180 tests passed locally. The export includes three briefs, three discussion pages, three dossiers, 21 evidence pages and their PNGs, the homepage, claim search, updates and methodology.
- Chromium tested those 34 reader pages at 320, 390, 768, 900, 990, 1080 and 1440 pixels for horizontal overflow. Automated axe checks at 320 and 1280 reported no violations. The browser checks included keyboard navigation, ambiguity and no-match states, malformed news and recovery, comparison swaps, evidence copying and citations. The input marker used for the privacy check appeared in no observed request. All three printouts fit one US Letter page. These checks do not establish full accessibility or real-world usability.
- The final build reached 44 of 45 feeds. Cato Institute returned HTTP 403. The source checker reached 15 of 20 references directly. Three IEA and two Congressional Research Service requests returned 403. Public web research reached the IEA material and corresponding congressional report pages. The two version-specific congressional PDF responses remain unconfirmed.
- Automatic record publication remains in trial mode with no completed check recorded in this checkout. No schedules, publishing permissions, paid agents or deployments were changed. Confirm the feedback destination is controlled and monitored before inviting sensitive corrections. No feedback message was sent.
- Before wider distribution, repeat with Safari, VoiceOver and Android TalkBack. Have an editor re-review each full record and its source scope. A recent revision can coexist with an older full review. An editor should also sample both rejected and retained news against the new relevance rules.

## How to find out whether it is better

Recruit readers with different prior views, including people who rarely seek political news. Randomize the order of tasks across Common Ground and the best alternative for each task. Use different topics to avoid recall. The thresholds below are proposed targets.

1. **Five-second purpose test.** After seeing only the opening screen, at least eight of ten should describe a sourced guide to public disagreements.
2. **Source and limits.** Give readers the electricity bill claim. At least eight of ten should locate the source within a minute and explain why a national or global estimate cannot determine their bill. Treat any mistaken belief that the site verified the number as a copy or interaction failure.
3. **Fair representation.** Pair readers with different views. Each explains the other’s strongest concern. Ask the listener to rate accuracy and record needed corrections.
4. **Freshness.** Show a recent headline next to a dated finding. Ask what changed in the reviewed record. Count correct answers separately from confidence.
5. **Return value.** Ask pairs to use one printed sheet without coaching. Record whether they can identify an agreement and an open question. Prioritize coverage expansion only after people can do this reliably.
