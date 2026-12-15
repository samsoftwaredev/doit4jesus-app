import { REMINDER_MINUTES, type CalendarEntry, type CalendarResult } from "./events.calendar.types";

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/gu, "");
const escape = (text: string) => text.replace(/[\\;,]/gu, "\\$&").replace(/\r?\n/gu, "\\n");

/** A standard calendar file for one date, with a reminder the day before. */
export function toCalendarFile(entry: CalendarEntry, now = new Date()): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DoItForJesus//Events//EN",
    "BEGIN:VEVENT",
    `UID:${stamp(entry.start)}-${stamp(now)}@doitforjesus.com`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(entry.start)}`,
    `DTEND:${stamp(entry.end)}`,
    `SUMMARY:${escape(entry.title)}`,
    entry.location ? `LOCATION:${escape(entry.location)}` : null,
    `DESCRIPTION:${escape(entry.notes)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(entry.title)}`,
    `TRIGGER:-PT${REMINDER_MINUTES}M`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .filter((line) => line !== null)
    .join("\r\n");
}

/** Browsers have no calendar access, so the entry is downloaded for the person's calendar app to open. */
export async function addToCalendar(entry: CalendarEntry): Promise<CalendarResult> {
  const url = URL.createObjectURL(new Blob([toCalendarFile(entry)], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "event.ics";
  link.click();
  URL.revokeObjectURL(url);
  return "added";
}
