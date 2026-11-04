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
npm test          # build + check the generated pages
npm run preview   # serve the built out/ folder
```

## Deploying

Hosted on **Vercel**: pushes to `main` deploy to production, and other branches
get preview URLs. Vercel detects Next.js automatically, so no extra config is needed.
The share-preview URL comes from Vercel's production domain.

To host it somewhere else (Netlify, Cloudflare Pages, GitHub Pages, S3, …), use
build command `npm run build` and output directory `out`, and set:

| Variable    | Purpose                                                    | Example                     |
| ----------- | ---------------------------------------------------------- | --------------------------- |
| `SITE_URL`  | Public URL, used for share-preview images                  | `https://commonground.org`  |
| `BASE_PATH` | Sub-path the site is served from (empty for a root domain) | `/CommonGround`             |

Content lives in `app/data.ts`.

## Live news

Each dossier has a **Latest developments** section, and the homepage lists the
newest reporting across all dossiers.

- **Sources and matching rules** live in `app/news/config.json`: public media,
  nonprofit and independent newsrooms, trade and legal press, nonpartisan
  research, and official federal records.
- **`scripts/fetch-news.mjs`** runs automatically before `npm run dev` and
  `npm run build` (or by hand with `npm run news`). It fetches every feed,
  files headlines under the matching dossier, and writes `app/news/latest.json`
  and `public/news.json`. Both are generated, so they are not committed. If no
  source is reachable, it keeps the last snapshot and the build still succeeds.
- **In the browser**, pages re-check `news.json` every 10 minutes while open,
  and query the Federal Register API directly, so official actions are always
  current.
- **Scheduled rebuilds**: `.github/workflows/refresh-news.yml` triggers a Vercel
  rebuild every 30 minutes. It needs a Vercel deploy hook saved as the GitHub
  secret `VERCEL_DEPLOY_HOOK`; setup steps are at the top of that file. On
  other hosts, call your host's build hook on a schedule instead.
