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
