import type { Metadata } from "next";
import "@fontsource-variable/newsreader/standard.css";
import "@fontsource-variable/newsreader/standard-italic.css";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import "./briefing.css";
import { absolute, siteUrl } from "./site";

const image = absolute("og.png");
const title = "Common Ground — Public debates, explained";
const description = "Read a 60-second briefing on a public debate, check the sources and compare the strongest arguments.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  openGraph: { title, description, images: [{ url: image, width: 1200, height: 630, alt: "Common Ground — Public debates, explained" }] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
  alternates: { types: { "application/rss+xml": [{ url: absolute("updates.xml"), title: "Common Ground — record updates" }] } },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
