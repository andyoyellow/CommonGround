import type { Metadata } from "next";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import "./globals.css";
import { absolute, siteUrl } from "./site";

const serif = Cormorant_Garamond({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const sans = DM_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

const image = new URL("og.png", siteUrl).href;
const title = "Common Ground — Start with what we share";
const description = "The common record, the open questions, and every side’s strongest case.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  openGraph: { title, description, images: [{ url: image, width: 1731, height: 909, alt: "Common Ground — Start with what we share" }] },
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
      <body className={`${serif.variable} ${sans.variable}`}>{children}</body>
    </html>
  );
}
