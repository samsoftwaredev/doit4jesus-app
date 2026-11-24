/** Formats an instant as a stable calendar key (YYYY-MM-DD) in the given IANA timezone. */
export function getDateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/** Moves a calendar key by whole calendar days without relying on 24-hour durations (DST-safe). */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10);
}

/** Advances an ISO calendar key by one day. */
export function getNextDateKey(dateKey: string): string {
  return addDaysToDateKey(dateKey, 1);
}
