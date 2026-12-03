// Public URL of the deployed site, used for share previews and the RSS feed.
// On Vercel this is filled in automatically from the production domain;
// elsewhere set SITE_URL.
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const siteUrl = (
  process.env.SITE_URL ?? (vercelUrl ? `https://${vercelUrl}` : "http://localhost:3000")
).replace(/\/?$/, "/");

const base = (process.env.BASE_PATH ?? "").replace(/^\/|\/$/g, "");

/** Absolute URL for a site path such as "debates/x/" (base path included). */
export const absolute = (path: string) => new URL(base ? `${base}/${path}` : path, siteUrl).href;
