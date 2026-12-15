import * as Calendar from "expo-calendar";
import { Platform } from "react-native";

import { REMINDER_MINUTES, type CalendarEntry, type CalendarResult } from "./events.calendar.types";

/**
 * Adds one date to the phone's calendar with a reminder the day before.
 *
 * iOS shows its own event form with the reminder filled in. Android's form cannot take a reminder, so the entry is
 * written directly to the main calendar.
 */
export async function addToCalendar(entry: CalendarEntry): Promise<CalendarResult> {
  const details = {
    alarms: [{ relativeOffset: -REMINDER_MINUTES }],
    endDate: entry.end,
    location: entry.location ?? undefined,
    notes: entry.notes,
    startDate: entry.start,
    title: entry.title,
  };

  const permission = await Calendar.requestCalendarPermissions(Platform.OS === "ios");
  if (!permission.granted) return "denied";

  if (Platform.OS === "ios") {
    const result = await Calendar.getDefaultCalendarSync().addEventWithForm(details);
    return result.action === "canceled" ? "cancelled" : "added";
  }

  const writable = (await Calendar.getCalendars()).filter((calendar) => calendar.allowsModifications);
  const target = writable.find((calendar) => calendar.isPrimary) ?? writable[0];
  if (!target) throw new Error("This device has no calendar that can be written to.");
  await target.createEvent(details);
  return "added";
}
