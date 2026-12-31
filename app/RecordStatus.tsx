"use client";

import { checkedDay, formatDay, isBehind } from "./record";
import { useNow } from "./useNow";

/**
 * When the record was last checked and last changed. The reader's own clock
 * decides whether checks are behind, so a stalled updater can't look current.
 */
export function RecordStatus({ lastChecked, lastChanged, lastReviewed }: { lastChecked: string | null; lastChanged: string; lastReviewed: string }) {
  const now = useNow();
  if (!lastChecked) return <>
    <span>Reviewed {lastReviewed}</span>
    <span>Last changed <time dateTime={lastChanged}>{formatDay(lastChanged)}</time></span>
  </>;
  return (
    <>
      <span>Checked <time dateTime={lastChecked}>{checkedDay(lastChecked)}</time></span>
      <span>Last changed <time dateTime={lastChanged}>{formatDay(lastChanged)}</time></span>
      {now !== null && isBehind(lastChecked, now) && <strong className="checks-behind">Automatic checks are behind</strong>}
    </>
  );
}
