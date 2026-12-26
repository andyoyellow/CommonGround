import { dossiers, formatDay } from "../data";
import { revisionGuid } from "../record";
import { absolute } from "../site";

// Rendered once at build time into out/updates.xml.
export const dynamic = "force-static";

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** An RSS item for every dated change to a dossier's reviewed record. */
export function GET() {
  const items = dossiers
    .flatMap((dossier) => dossier.revisions.map((revision) => ({ dossier, revision })))
    .sort((a, b) => b.revision.date.localeCompare(a.revision.date));
  const link = (slug: string) => absolute(`debates/${slug}/`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Common Ground — record updates</title>
<link>${escape(absolute(""))}</link>
<atom:link href="${escape(absolute("updates.xml"))}" rel="self" type="application/rss+xml"/>
<description>Each time a dossier’s reviewed record changes: new evidence, revised claims, and corrections. Automatic headlines are not included.</description>
<language>en-us</language>
${items.map(({ dossier, revision }) => `<item>
<title>${escape(`${dossier.shortTitle}: ${revision.summary.length > 90 ? `${revision.summary.slice(0, 87).replace(/\s+\S*$/, "")}…` : revision.summary}`)}</title>
<link>${escape(`${link(dossier.slug)}#revisions`)}</link>
<guid isPermaLink="false">${escape(revisionGuid(dossier.slug, revision))}</guid>
<pubDate>${new Date(`${revision.date}T12:00:00Z`).toUTCString()}</pubDate>
<category>${escape(dossier.category)}</category>
<description>${escape(`${formatDay(revision.date)}${revision.tiers.length ? ` · ${revision.tiers.join(", ")}` : ""}. ${revision.summary}`)}</description>
</item>`).join("\n")}
</channel>
</rss>
`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
