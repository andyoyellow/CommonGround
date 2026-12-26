// Fonts for generated share images. Satori (next/og) needs TTF/OTF data, so we
// fetch the site's serif from Google Fonts at build time—the browser
// uses locally packaged variable fonts. If the network is down, images fall back to the built-in font.

type Font = { name: string; data: ArrayBuffer; weight: 400 | 600 | 700; style: "normal" };

async function googleFont(family: string, weight: 400 | 600 | 700): Promise<Font | null> {
  try {
    // Without a modern browser user agent, Google serves TrueType instead of WOFF2.
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}`, { signal: AbortSignal.timeout(10000) })).text();
    const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
    if (!url) return null;
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    return response.ok ? { name: family, data: await response.arrayBuffer(), weight, style: "normal" } : null;
  } catch {
    return null;
  }
}

let cached: Promise<Font[]> | null = null;
export function shareFonts() {
  cached ??= Promise.all([googleFont("Newsreader", 600), googleFont("DM Sans", 400), googleFont("DM Sans", 700)])
    .then((fonts) => fonts.filter((font): font is Font => font !== null));
  return cached;
}
