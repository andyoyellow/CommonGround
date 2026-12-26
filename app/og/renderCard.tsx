import { readFile } from "node:fs/promises";
import { ImageResponse } from "next/og";
import { covers } from "../covers";
import type { getCard } from "../evidence";
import { formatDay } from "../record";
import { siteUrl } from "../site";
import { shareFonts } from "./fonts";

type Card = NonNullable<ReturnType<typeof getCard>>;

// One social preview per claim. Keep the evidence tier and citations with the
// image even when readers save it and send it outside Common Ground.
export async function renderCard({ dossier, item, tier, sources }: Card) {
  const [fonts, art] = await Promise.all([
    shareFonts(),
    readFile(`${process.cwd()}/app/og/art/${covers[dossier.slug] ?? "meeting"}.jpg`),
  ]);
  const serif = fonts.some(f => f.name === "Newsreader") ? "Newsreader" : undefined;
  const sans = fonts.some(f => f.name === "DM Sans") ? "DM Sans" : undefined;
  const publishers = [...new Set(sources.map(source => source.publisher))].join(" · ");
  const title = item.flag ? "This claim may be out of date." : item.title;
  const body = item.flag?.reason ?? item.text;
  const accent = { rust: "#9de4dc", ochre: "#ffbad2", green: "#cbbaff" }[dossier.accent];
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#190d28", color: "#fffaf4", fontFamily: sans }}>
      <div style={{ display: "flex", width: 910, padding: "38px 48px", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
          <svg width="52" height="32" viewBox="0 0 52 32" fill="none">
            <circle cx="16" cy="16" r="15" stroke="#ffadcf" strokeWidth="2" />
            <circle cx="36" cy="16" r="15" stroke="#92e8de" strokeWidth="2" />
            <path d="M26 4.82a15 15 0 0 1 0 22.36 15 15 0 0 1 0-22.36Z" fill="#ffebce" />
          </svg>
          <span style={{ fontSize: 31, fontFamily: serif }}>Common Ground</span>
          <span style={{ marginLeft: "auto", color: accent, fontSize: 19, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>{item.flag ? "Caution" : tier}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: accent, marginBottom: 16 }}>{dossier.shortTitle}</span>
          <div style={{ fontFamily: serif, fontSize: title.length > 58 ? 42 : 49, lineHeight: 1.08, letterSpacing: -1 }}>{title}</div>
          <div style={{ fontSize: body.length > 370 ? 20 : body.length > 270 ? 23 : 26, lineHeight: 1.32, marginTop: 15, color: "#eee7f2" }}>{body}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid #88778f", paddingTop: 16, fontSize: 18, lineHeight: 1.3 }}>
          <span>{publishers}</span>
          <div style={{ display: "flex", justifyContent: "space-between", color: accent, marginTop: 8 }}>
            <span>Record updated {formatDay(dossier.revisions[0].date)}</span>
            <span>{new URL(siteUrl).host}</span>
          </div>
        </div>
      </div>
      <div style={{ width: 290, height: 630, backgroundImage: `url(data:image/jpeg;base64,${art.toString("base64")})`, backgroundSize: "cover" }} />
    </div>,
    { width: 1200, height: 630, fonts }
  );
}
