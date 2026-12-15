export type CalendarEntry = {
  title: string;
  start: Date;
  end: Date;
  location: string | null;
  notes: string;
};

/** "cancelled" means the person closed the calendar form; "denied" that access was refused. */
export type CalendarResult = "added" | "cancelled" | "denied";

export const REMINDER_MINUTES = 24 * 60;
