import { taiwanCalendarDay } from "@/lib/app-day";
import type { PortfolioEvent } from "@/lib/services/portfolio-events";

type Entry = {
  version: string;
  day: number;
  expires: number;
  request: Promise<PortfolioEvent[]>;
  events?: PortfolioEvent[];
};

// One browser-memory entry. Never put private events in persistent storage.
// Consumers share the request, so unmounting one must not abort the others.
let entry: Entry | undefined;

export function readFeed(version: string) {
  const now = new Date();
  if (
    entry?.version === version &&
    entry.expires > now.getTime() &&
    entry.day === taiwanCalendarDay(now).getTime()
  )
    return entry;
}

export function loadFeed(version: string) {
  const cached = readFeed(version);
  if (cached) return cached.request;

  const current: Entry = {
    version,
    day: taiwanCalendarDay(new Date()).getTime(),
    expires: Date.now() + 60_000,
    request: fetch("/api/portfolio-events")
      .then(async (response) => {
        if (!response.ok) throw new Error("Event feed unavailable");
        const { data } = (await response.json()) as { data: PortfolioEvent[] };
        current.events = data;
        return data;
      })
      .catch((error) => {
        if (entry === current) entry = undefined;
        throw error;
      }),
  };
  entry = current;
  return current.request;
}
