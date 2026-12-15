import { toZonedParts, zonedToIso } from "./events.format";
import type { CommunityFilters, EventAudience } from "./events.types";

export const DATE_FILTERS = ["any", "thisWeek", "thisMonth", "custom"] as const;
/** Miles; 0 means no limit. */
export const DISTANCE_FILTERS = [0, 10, 25, 50, 100] as const;
/** Dollars; -1 means no limit and 0 means free. */
export const PRICE_FILTERS = [-1, 0, 25, 100] as const;

export type BrowseFilters = {
  audiences: EventAudience[];
  when: (typeof DATE_FILTERS)[number];
  from: string;
  to: string;
  maxMiles: number;
  maxPrice: number;
};

export const NO_FILTERS: BrowseFilters = { audiences: [], when: "any", from: "", to: "", maxMiles: 0, maxPrice: -1 };

const DAY = 86_400_000;

/** Turns the screen's choices into the API query. Days are rounded to midnight so the query stays stable. */
export function toCommunityFilters(filters: BrowseFilters, now = Date.now()): CommunityFilters {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago";
  const midnight = (date: string, addDays = 0) => {
    const start = zonedToIso(date, "00:00", timezone);
    return start ? new Date(Date.parse(start) + addDays * DAY).toISOString() : undefined;
  };
  const today = toZonedParts(now, timezone).date;
  const range: CommunityFilters =
    filters.when === "thisWeek"
      ? { to: midnight(today, 8) }
      : filters.when === "thisMonth"
        ? { to: midnight(today, 31) }
        : filters.when === "custom"
          ? { from: midnight(filters.from), to: midnight(filters.to, 1) }
          : {};

  return Object.fromEntries(
    Object.entries({
      ...range,
      audiences: filters.audiences.length ? filters.audiences : undefined,
      maxMiles: filters.maxMiles || undefined,
      maxPriceCents: filters.maxPrice >= 0 ? filters.maxPrice * 100 : undefined,
    }).filter(([, value]) => value !== undefined),
  );
}
