import { useEffect, useState } from "react";

/**
 * The customer's current local time, read in the browser only (null during server
 * rendering and the first render, so both match). Updated every 30 seconds, so a slot
 * that has just passed disappears without a refresh.
 */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
