// Dates and ids for the record's change log and automatic checks. No imports,
// so tests can load it directly.

const BEHIND_AFTER_MS = 72 * 60 * 60 * 1000;

const longDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
/** "2026-11-04" → "November 4, 2026". */
export const formatDay = (iso: string) => longDate.format(new Date(`${iso}T12:00:00Z`));

const pacificDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
/** The day a check finished. Checks run early in the morning, Pacific time. */
export const checkedDay = (iso: string) => pacificDate.format(new Date(iso));

/** True when automatic checks have run before but not in the last three days. */
export const isBehind = (lastChecked: string | null, now: number) =>
  lastChecked !== null && now - Date.parse(lastChecked) > BEHIND_AFTER_MS;

/** Feed readers use this to tell entries apart, so an entry's id must never change. */
export const revisionGuid = (slug: string, { id, date, summary }: { id?: string; date: string; summary: string }) =>
  id ? `${slug}:${id}` : `${slug}:${date}:${summary.slice(0, 40)}`;
