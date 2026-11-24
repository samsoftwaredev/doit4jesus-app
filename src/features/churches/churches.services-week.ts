import { addDaysToDateKey, getDateKey } from "./churches.dates";
import type { ChurchServiceType, UpcomingChurchService } from "./churches.types";

export type ServiceDaySection = {
  dateKey: string;
  data: UpcomingChurchService[];
};

export const WEEK_DAYS_BACK = 1;
export const WEEK_DAYS_AHEAD = 14;

/** Start of the device's calendar day `daysBack` days before `now`, as an ISO instant for the API's `from`. */
export function getWeekWindowStart(now: Date, daysBack: number = WEEK_DAYS_BACK): string {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBack, 0, 0, 0, 0);
  return start.toISOString();
}

/** Device-local calendar key for `now`. */
export function getLocalDateKey(now: Date): string {
  return getDateKey(now, Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/**
 * Groups services into one section per calendar day, bucketed by each church's own timezone so a Saturday-evening
 * Mass never lands on the wrong day. Every day from yesterday to a week ahead is present, even when empty.
 */
export function groupServicesByDay(
  services: UpcomingChurchService[],
  now: Date,
  serviceType: ChurchServiceType | "all" = "all",
): ServiceDaySection[] {
  const todayKey = getLocalDateKey(now);
  const buckets = new Map<string, UpcomingChurchService[]>();
  for (let offset = -WEEK_DAYS_BACK; offset <= WEEK_DAYS_AHEAD; offset += 1) {
    buckets.set(addDaysToDateKey(todayKey, offset), []);
  }
  for (const service of services) {
    if (serviceType !== "all" && service.serviceType !== serviceType) continue;
    const key = getDateKey(new Date(service.startsAt), service.timezone);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(service);
  }
  return [...buckets.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([dateKey, data]) => ({
      dateKey,
      data: [...data].sort(
        (left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt) || left.id.localeCompare(right.id),
      ),
    }));
}

/** A service is over once its end (or one hour after start when no end is known) has passed. */
export function hasServiceEnded(service: UpcomingChurchService, now: Date): boolean {
  const end = service.endsAt ? Date.parse(service.endsAt) : Date.parse(service.startsAt) + 60 * 60 * 1000;
  return end < now.getTime();
}
