import { lastChecked } from "../data";

// Rendered once at build time into out/record-status.json. The updater polls it
// to confirm that a change is live.
export const dynamic = "force-static";

export const GET = () => Response.json({ lastChecked });
