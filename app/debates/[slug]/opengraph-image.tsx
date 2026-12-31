import Mark from "../../Mark";
import { ImageResponse } from "next/og";
import { dossiers, getDossier } from "../../data";
import { shareFonts } from "../../og/fonts";

export const alt = "A Common Ground dossier: the common record, the open questions, and every side’s strongest case.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return dossiers.map((dossier) => ({ slug: dossier.slug }));
}

const accents = { rust: "#9de4dc", ochre: "#ffbad2", green: "#cbbaff" } as const;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dossier = getDossier(slug)!;
  const fonts = await shareFonts();
  const serif = fonts.some((font) => font.name === "Newsreader") ? "Newsreader" : undefined;
  const sans = fonts.some((font) => font.name === "DM Sans") ? "DM Sans" : undefined;
  const question = dossier.question;
  const record = dossier.commonGroundFlag ? "This summary may be out of date. Check the sources and revision log." : dossier.commonGround.length > 210 ? `${dossier.commonGround.slice(0, 207).replace(/\s+\S*$/, "")}…` : dossier.commonGround;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#190d28", color: "#fffaf4", fontFamily: sans }}>
        <div style={{ height: 14, width: "100%", background: accents[dossier.accent] }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "44px 64px 48px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 20, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: accents[dossier.accent] }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <Mark light />
              <span style={{ color: "#fffaf4", fontFamily: serif, fontSize: 34, letterSpacing: 0, textTransform: "none" }}>Common Ground</span>
            </div>
            <span>Dossier {dossier.number} · {dossier.category}</span>
          </div>
          <div style={{ marginTop: 58, maxWidth: 995, fontFamily: serif, fontSize: question.length > 70 ? 57 : 64, lineHeight: 1.02, letterSpacing: -1.5, fontWeight: 600 }}>{question}</div>
          <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", borderTop: "1px solid #8c7c99", paddingTop: 22 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 18, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: "#9de4dc" }}>
              The common record
            </div>
            <span style={{ marginTop: 10, fontSize: 25, lineHeight: 1.4, color: "#ebe3ef" }}>{record}</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
