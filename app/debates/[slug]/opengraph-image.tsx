import { ImageResponse } from "next/og";
import { dossiers, getDossier } from "../../data";
import { shareFonts } from "../../og/fonts";

export const alt = "A Common Ground dossier: the common record, the open questions, and every side’s strongest case.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return dossiers.map((dossier) => ({ slug: dossier.slug }));
}

const accents = { rust: "#a64e32", ochre: "#b88732", green: "#2d5143" } as const;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dossier = getDossier(slug)!;
  const fonts = await shareFonts();
  const serif = fonts.some((font) => font.name === "Cormorant Garamond") ? "Cormorant Garamond" : undefined;
  const sans = fonts.some((font) => font.name === "DM Sans") ? "DM Sans" : undefined;
  const question = dossier.question;
  const record = dossier.commonGround.length > 210 ? `${dossier.commonGround.slice(0, 207).replace(/\s+\S*$/, "")}…` : dossier.commonGround;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#f2eee4", color: "#20231f", fontFamily: sans }}>
        <div style={{ height: 14, width: "100%", background: accents[dossier.accent] }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "44px 64px 48px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 20, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: "#a64e32" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 44, height: 44, borderRadius: 22, background: "#2d5143", color: "#f2eee4", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, letterSpacing: 1 }}>CG</div>
              <span style={{ color: "#20231f", fontFamily: serif, fontSize: 30, letterSpacing: 0, textTransform: "none" }}>Common Ground</span>
            </div>
            <span>Dossier {dossier.number} · {dossier.category}</span>
          </div>
          <div style={{ marginTop: 40, fontFamily: serif, fontSize: question.length > 70 ? 62 : 72, lineHeight: 1.02, letterSpacing: -1.5, fontWeight: 600 }}>{question}</div>
          <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", borderTop: "2px solid #20231f", paddingTop: 22 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 18, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase", color: "#2d5143" }}>
              {/* Drawn rather than typed: the share-image fonts have no ◎ glyph. */}
              <div style={{ width: 22, height: 22, borderRadius: 11, border: "2px solid #2d5143", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ width: 8, height: 8, borderRadius: 4, background: "#2d5143" }} />
              </div>
              The common record
            </div>
            <span style={{ marginTop: 10, fontSize: 25, lineHeight: 1.4, color: "#5f635a" }}>{record}</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
