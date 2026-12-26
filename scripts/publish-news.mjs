// Uploads public/news.json to Vercel Blob so open pages pick up fresh headlines
// without a rebuild. Run after scripts/fetch-news.mjs, with
// BLOB_READ_WRITE_TOKEN set. Prints the public URL to use as NEXT_PUBLIC_NEWS_URL.

import { readFile } from "node:fs/promises";
import { put } from "@vercel/blob";

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error("[news] BLOB_READ_WRITE_TOKEN is not set; nothing to publish.");
  process.exit(1);
}

const body = await readFile(new URL("../public/news.json", import.meta.url), "utf8");
JSON.parse(body); // never publish a broken file

const blob = await put("news/news.json", body, {
  access: "public",
  addRandomSuffix: false,
  allowOverwrite: true,
  contentType: "application/json",
  // Readers see a new snapshot within a minute of each refresh.
  cacheControlMaxAge: 60,
});
console.log(`[news] Published ${blob.url}`);
