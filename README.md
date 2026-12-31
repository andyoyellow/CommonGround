# Common Ground

A civic guide to difficult questions: the common record, the open questions,
and every side's strongest case.

Built with Next.js as a fully static site. `npm run build` writes plain
HTML/CSS/JS to `out/`, which any static host can serve.

The [design, product and engineering review](docs/review-2026-12-30/README.md)
includes the December 2026 comparison and desktop and mobile previews.

## Reader tools

- `/check/` matches English phrases to issues defined in `app/check/match.ts`.
  It runs locally in the browser. Opposing claims can match the same topic.
  Each path has a question to ask about the original story, current evidence,
  a disagreement and an open question. Keep personal input out of URLs and logs.
- Each guide links to `briefing/`, `discuss/` and `evidence/<id>/` under its
  debate path. The printable discussion sheet resolves its fact and question
  from the current record. Check print layout when modifying text or positions.
- For new debates, add a cover mapping and corresponding standard and small
  WebP files, a JPEG for social images, a discussion prompt, matching rules
  and an example. Run the discovery tests with the full build.

## Local development

Requires Node.js `>=22.13.0`.

```bash
npm install
npm run dev       # http://localhost:3000
npm test          # build + check the content and the generated pages
npm run preview   # serve the built out/ folder
npm run check-links  # check every dossier source link (needs network)
```

## Deploying

Hosted on **Vercel**: pushes to `main` deploy to production, and other branches
get preview URLs. `vercel.json` only sets content types for the generated share
images and the RSS feed. The share-preview URL comes from Vercel's production domain.

To host it somewhere else (Netlify, Cloudflare Pages, GitHub Pages, S3, …), use
build command `npm run build` and output directory `out`, and set:

| Variable    | Purpose                                                    | Example                     |
| ----------- | ---------------------------------------------------------- | --------------------------- |
| `SITE_URL`  | Public URL, used for share-preview images                  | `https://commonground.org`  |
| `BASE_PATH` | Sub-path the site is served from (empty for a root domain) | `/CommonGround`             |
| `NEXT_PUBLIC_NEWS_URL` | Optional. Where pages poll for fresh headlines (see Live news) | Vercel Blob URL |
| `NEXT_PUBLIC_CORRECTIONS_EMAIL` | Optional verified public mailbox for corrections. With no endpoint, the form opens a draft to this address. With neither setting, feedback is hidden. | `editor@example.org` |
| `NEXT_PUBLIC_FEEDBACK_ENDPOINT` | Optional form service that accepts a JSON POST. Takes precedence over email for submissions. | `https://formspree.io/f/…` |

On hosts other than Vercel, serve `debates/*/opengraph-image` as `image/png`.

## Content

Each dossier is one file in `content/dossiers/<slug>.json`; `app/data.ts`
defines its shape. `tests/content.test.mjs` checks that every cited source
exists and is cited, that open-question ids resolve, that every driver has
one stance per position, and that the revision log is dated newest first.

- **Revisions:** when the reviewed record changes, add an entry at the top of
  `revisions` (date, tiers touched, summary). It appears in the dossier's
  "What changed" log, on `/updates/`, and in the RSS feed at `/updates.xml`.
- **Open questions:** each "Still unresolved" item has an `id`; resolution
  conditions are `watch-1`, `watch-2`, … in order. Drivers and the news
  rules refer to them by these ids.

## Live news

Each dossier has a **Latest developments** section, and the homepage lists the
newest reporting across all dossiers.

- **Sources and matching rules** live in `app/news/config.json`: public media,
  commercial, independent and nonprofit newsrooms across the spectrum, policy
  research, trade and legal press, and official federal records. Per topic,
  `require` and `excludeTitle` keep headlines in scope, and `questions` tags a
  headline with the open question it bears on.
- **`scripts/fetch-news.mjs`** runs automatically before `npm run dev` and
  `npm run build` (or by hand with `npm run news`). It fetches every feed,
  files headlines under the matching dossier, and writes `app/news/latest.json`
  and `public/news.json`. Both are generated, so they are not committed. If no
  source is reachable, it keeps the last snapshot and the build still succeeds.
- **In the browser**, pages re-check `news.json` every 10 minutes while open,
  and query the Federal Register API directly, with saved results available if a refresh fails. The publisher preserves the
  previous public snapshot when no sources respond.
- **Scheduled refresh**: `.github/workflows/refresh-news.yml` fetches the news
  every 30 minutes and uploads `news.json` to Vercel Blob
  (`scripts/publish-news.mjs`), so open pages update without a deploy; the
  site itself rebuilds once a day. It needs the GitHub secrets
  `BLOB_READ_WRITE_TOKEN` and `VERCEL_DEPLOY_HOOK`, plus `NEXT_PUBLIC_NEWS_URL`
  in Vercel. Setup steps are at the top of that file. Until the Blob token is
  set, it falls back to rebuilding every 30 minutes.

## Automatic record updates

This checks the factual record every day and can publish corrections without a
person reviewing each one. `content/record/config.json` sets the mode:
**`trial`** saves results to the `record-trial` branch only, and `live` commits
to `main`. It is in trial mode.

1. **Research.** A Claude agent hosted by Anthropic (Managed Agents) checks the
   dossiers daily at 4 AM Pacific and proposes at most three changes, each with
   word-for-word passages from the sources it opened. It can use only the sites
   in `content/record/sources.json`, and has no access to this repository.
2. **Checks.** `.github/workflows/record-updater.yml` runs every three hours.
   Code confirms that each passage really appears in the page the agent opened
   and that the change follows the sourcing rules (`scripts/record/rules.mjs`).
3. **Second review.** A separate agent tries to disprove the change, including
   the public note that explains it. Any doubt means it is not published.
   If the current text looks doubtful, the claim is flagged instead.
4. **Publish.** The site's tests and build must pass. Every change keeps its
   before and after text and its evidence in the dossier's `revisions`.

**Commands** are in GitHub → Actions → Record updater → Run workflow: `undo`
with a change id reverses one change and stops it from coming back, `pause` and
`resume` control the schedule, `run` starts a check now, `publish` handles
finished checks now, `setup` creates or updates the agents after a change to
their prompts or the approved sites, `probe` tests how pages are read, and
`planted` sends deliberately bad proposals through the checks; all must fail.

**Cost limits** are in `content/record/config.json`, in US cents: each research
run, each second review, and a monthly total that pauses the schedule. The
monthly total comes from Anthropic's own cost figures and is checked every three hours, so also set a spending limit on the
Anthropic workspace.
