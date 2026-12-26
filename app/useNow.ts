import { useEffect, useState } from "react";

/** Ticks once a minute so relative times stay current; null until mounted (avoids hydration mismatch). */
export function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}
