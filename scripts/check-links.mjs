// Checks that every source link in content/dossiers/*.json still resolves.
// Network-dependent, so it is separate from `npm test`: run `npm run check-links`.
// Some publishers block automated requests; those are reported as warnings,
// not failures, so a person can check them by hand.

import { readdir, readFile } from "node:fs/promises";

const dir = new URL("../content/dossiers/", import.meta.url);
const sources = [];
for (const name of (await readdir(dir)).filter((file) => file.endsWith(".json"))) {
  const dossier = JSON.parse(await readFile(new URL(name, dir), "utf8"));
  for (const source of dossier.sources) sources.push({ slug: dossier.slug, ...source });
}

const headers = { "user-agent": "Mozilla/5.0 (compatible; CommonGroundLinkCheck/1.0)", accept: "text/html,application/pdf,*/*" };
async function status(url) {
  for (const method of ["HEAD", "GET"]) {
    try {
      const response = await fetch(url, { method, headers, redirect: "follow", signal: AbortSignal.timeout(20000) });
      if (response.ok || method === "GET") return response.status;
    } catch (error) {
      if (method === "GET") return `error: ${error.cause?.code ?? error.message}`;
    }
  }
}

// Some sites answer every scripted request with an error (ftc.gov returns 404
// even for its homepage). If the site's homepage fails too, the link can't be
// judged automatically, so it is a warning rather than a failure.
const results = await Promise.all(sources.map(async (source) => {
  const code = await status(source.url);
  const failed = !(typeof code === "number" && code < 400);
  const siteBlocks = failed && !(await status(new URL("/", source.url).href).then((root) => typeof root === "number" && root < 400));
  return { source, status: code, siteBlocks };
}));
let broken = 0;
let unverified = 0;
for (const { source, status: code, siteBlocks } of results) {
  const blocked = siteBlocks || code === 401 || code === 403 || code === 429;
  const ok = typeof code === "number" && code < 400;
  if (!ok) {
    if (blocked) unverified += 1;
    else broken += 1;
    console.log(`${blocked ? "WARN" : "FAIL"} ${code}${siteBlocks ? " (site unreachable to checker)" : ""}  ${source.slug}/${source.id}  ${source.url}`);
  }
}
console.log(`${results.length - broken - unverified} of ${results.length} source links resolve, ${unverified} unverified, ${broken} broken.`);
process.exitCode = broken ? 1 : 0;
