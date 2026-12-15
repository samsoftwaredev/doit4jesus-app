import type { CommunityEvent } from "./events.types";

export function eventLocale(language: string | undefined): string {
  return language === "es" ? "es-MX" : "en-US";
}

export function formatEventDate(value: string, timezone: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone: timezone,
    weekday: "short",
  }).format(new Date(value));
}

export function formatPrice(priceCents: number, locale: string, freeLabel: string): string {
  if (priceCents === 0) return freeLabel;
  return new Intl.NumberFormat(locale, { currency: "USD", style: "currency" }).format(priceCents / 100);
}

export function formatPlace(event: CommunityEvent, onlineLabel: string): string {
  const venue = event.location ? `${event.location.name}, ${event.location.city}` : null;
  return [venue, event.eventType === "physical" ? null : onlineLabel].filter(Boolean).join(" · ");
}

/** Splits an instant into the date and time it shows on clocks in a time zone. */
export function toZonedParts(value: string | number, timezone: string): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      month: "2-digit",
      timeZone: timezone,
      year: "numeric",
    })
      .formatToParts(new Date(value))
      .map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Turns a wall-clock date and time in a time zone into an instant. Null when it is not a real local time. */
export function zonedToIso(date: string, time: string, timezone: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/u.exec(`${date} ${time}`);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [number, number, number, number, number];
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);
  const offsetAt = (instant: number) => {
    const local = toZonedParts(instant, timezone);
    return Date.parse(`${local.date}T${local.time}:00Z`) - instant;
  };
  const first = wallClock - offsetAt(wallClock);
  const instant = wallClock - offsetAt(first);
  const result = toZonedParts(instant, timezone);
  return result.date === date && result.time === time ? new Date(instant).toISOString() : null;
}

/** Formats a calendar date (YYYY-MM-DD) without shifting it into another time zone. */
export function formatDay(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC", weekday: "short" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

/** Turn-by-turn directions in the platform's maps app. */
export function directionsUrl(event: CommunityEvent, platform: string): string | null {
  const { location } = event;
  if (!location) return null;
  const destination = encodeURIComponent(
    [location.addressLine1, location.city, location.regionName, location.postalCode].filter(Boolean).join(", "),
  );
  return platform === "ios"
    ? `https://maps.apple.com/?daddr=${destination}`
    : `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
}

/** The device-local Date a picker shows for a form value; now when the value is empty. */
export function toPickerDate(value: string, mode: "date" | "time"): Date {
  const now = new Date();
  const parts = value.split(mode === "date" ? "-" : ":").map(Number);
  if (!value || parts.some(Number.isNaN)) return now;
  return mode === "date"
    ? new Date(parts[0]!, parts[1]! - 1, parts[2]!, 12)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate(), parts[0]!, parts[1]!);
}

/** The form value for what a picker returned. */
export function fromPickerDate(date: Date, mode: "date" | "time"): string {
  const pad = (number: number) => String(number).padStart(2, "0");
  return mode === "date"
    ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    : `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
