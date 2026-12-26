# Common Ground

A civic guide to difficult questions: the common record, the open questions,
and every side's strongest case.

Built with Next.js as a fully static site. `npm run build` writes plain
HTML/CSS/JS to `out/`, which any static host can serve.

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
| `NEXT_PUBLIC_FEEDBACK_ENDPOINT` | Optional. A form service that accepts a JSON POST, e.g. Formspree. Without it, the feedback form opens the reader's email app | `https://formspree.io/f/…` |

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
  and query the Federal Register API directly, so official actions are always
  current.
- **Scheduled refresh**: `.github/workflows/refresh-news.yml` fetches the news
  every 30 minutes and uploads `news.json` to Vercel Blob
  (`scripts/publish-news.mjs`), so open pages update without a deploy; the
  site itself rebuilds once a day. It needs the GitHub secrets
  `BLOB_READ_WRITE_TOKEN` and `VERCEL_DEPLOY_HOOK`, plus `NEXT_PUBLIC_NEWS_URL`
  in Vercel. Setup steps are at the top of that file. Until the Blob token is
  set, it falls back to rebuilding every 30 minutes.
