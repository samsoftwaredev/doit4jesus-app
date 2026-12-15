import { toZonedParts, zonedToIso } from "./events.format";
import type { CommunityEvent, EventAudience, EventFaq, EventFrequency, EventInput, EventType } from "./events.types";

export const DURATION_UNITS = { minutes: 1, hours: 60, days: 1440 } as const;
export type DurationUnit = keyof typeof DURATION_UNITS;

export type EventDraft = {
  title: string;
  description: string;
  imageUrl: string;
  eventUrl: string;
  eventType: EventType;
  onlineUrl: string;
  church: { id: string; name: string } | null;
  dioceseId: string | null;
  locationName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  regionName: string;
  postalCode: string;
  timezone: string;
  date: string;
  time: string;
  durationValue: string;
  durationUnit: DurationUnit;
  frequency: EventFrequency;
  interval: string;
  weekdays: number[];
  seriesEndsOn: string;
  deadlineDate: string;
  deadlineTime: string;
  capacity: string;
  price: string;
  faq: EventFaq[];
  audiences: EventAudience[];
};

export type EventDraftError =
  "required" | "onlineUrl" | "address" | "dateTime" | "duration" | "price" | "capacity" | "deadline" | "audiences";

export function blankEventDraft(timezone: string): EventDraft {
  return {
    addressLine1: "",
    addressLine2: "",
    audiences: ["all"],
    capacity: "",
    church: null,
    city: "",
    date: "",
    deadlineDate: "",
    deadlineTime: "",
    description: "",
    dioceseId: null,
    durationUnit: "hours",
    durationValue: "",
    eventType: "physical",
    eventUrl: "",
    faq: [],
    frequency: "once",
    imageUrl: "",
    interval: "1",
    locationName: "",
    onlineUrl: "",
    postalCode: "",
    price: "0",
    regionName: "",
    seriesEndsOn: "",
    time: "",
    timezone,
    title: "",
    weekdays: [],
  };
}

export function draftFromEvent(event: CommunityEvent): EventDraft {
  const start = toZonedParts(event.startsAt, event.timezone);
  const deadline = event.deadline ? toZonedParts(event.deadline, event.timezone) : null;
  const minutes = event.durationMinutes;
  const durationUnit: DurationUnit =
    !minutes || minutes % 1440 === 0 ? "days" : minutes % 60 === 0 ? "hours" : "minutes";

  return {
    addressLine1: event.location?.addressLine1 ?? "",
    addressLine2: event.location?.addressLine2 ?? "",
    audiences: event.audiences,
    capacity: event.capacity?.toString() ?? "",
    church: event.church ? { id: event.church.id, name: event.church.name ?? "" } : null,
    city: event.location?.city ?? "",
    date: start.date,
    deadlineDate: deadline?.date ?? "",
    deadlineTime: deadline?.time ?? "",
    description: event.description,
    dioceseId: event.diocese?.id ?? null,
    durationUnit: minutes ? durationUnit : "hours",
    durationValue: minutes ? String(minutes / DURATION_UNITS[durationUnit]) : "",
    eventType: event.eventType,
    eventUrl: event.eventUrl ?? "",
    faq: event.faq,
    frequency: event.frequency,
    imageUrl: event.imageUrl ?? "",
    interval: String(event.interval),
    locationName: event.location?.name ?? "",
    onlineUrl: event.onlineUrl ?? "",
    postalCode: event.location?.postalCode ?? "",
    price: String(event.priceCents / 100),
    regionName: event.location?.regionName ?? "",
    seriesEndsOn: event.seriesEndsOn ?? "",
    time: start.time,
    timezone: event.timezone,
    title: event.title,
    weekdays: event.weekdays,
  };
}

/** Checks the form and builds the API payload. The server validates everything again. */
export function toEventInput(draft: EventDraft): { input: EventInput } | { error: EventDraftError } {
  const text = (value: string) => value.trim() || null;
  if (!draft.title.trim() || !draft.description.trim()) return { error: "required" };
  if (draft.eventType !== "physical" && !/^https?:\/\/\S+$/u.test(draft.onlineUrl.trim())) {
    return { error: "onlineUrl" };
  }
  const needsAddress = draft.eventType !== "online" && !draft.church;
  if (
    needsAddress &&
    (!draft.locationName.trim() ||
      !draft.addressLine1.trim() ||
      !draft.city.trim() ||
      !/^\d{5}(-\d{4})?$/u.test(draft.postalCode.trim()))
  ) {
    return { error: "address" };
  }
  const startsAt = zonedToIso(draft.date, draft.time, draft.timezone);
  if (!startsAt) return { error: "dateTime" };

  const durationMinutes = draft.durationValue
    ? Math.round(Number(draft.durationValue) * DURATION_UNITS[draft.durationUnit])
    : null;
  if (durationMinutes !== null && !(durationMinutes >= 15 && durationMinutes <= 10_080)) return { error: "duration" };

  const price = Number(draft.price || 0);
  if (!(price >= 0 && price <= 1000)) return { error: "price" };

  const capacity = draft.capacity ? Number(draft.capacity) : null;
  if (capacity !== null && !(Number.isInteger(capacity) && capacity >= 1)) return { error: "capacity" };

  const deadline = draft.deadlineDate
    ? zonedToIso(draft.deadlineDate, draft.deadlineTime || "23:59", draft.timezone)
    : null;
  if (draft.deadlineDate && (!deadline || (draft.frequency === "once" && deadline > startsAt))) {
    return { error: "deadline" };
  }
  if (draft.audiences.length < 1 || draft.audiences.length > 3) return { error: "audiences" };

  return {
    input: {
      audiences: draft.audiences,
      capacity,
      churchId: draft.church?.id ?? null,
      deadline,
      description: draft.description.trim(),
      dioceseId: draft.church ? null : draft.dioceseId,
      durationMinutes,
      eventType: draft.eventType,
      eventUrl: text(draft.eventUrl),
      faq: draft.faq.filter((item) => item.question.trim() && item.answer.trim()),
      frequency: draft.frequency,
      imageUrl: text(draft.imageUrl),
      interval: Math.min(Math.max(Math.round(Number(draft.interval)) || 1, 1), 52),
      onlineUrl: draft.eventType === "physical" ? null : draft.onlineUrl.trim(),
      priceCents: Math.round(price * 100),
      seriesEndsOn: draft.frequency === "once" ? null : text(draft.seriesEndsOn),
      startsAt,
      timezone: draft.timezone,
      title: draft.title.trim(),
      weekdays: draft.frequency === "weekly" ? draft.weekdays : [],
      ...(needsAddress
        ? {
            addressLine1: draft.addressLine1.trim(),
            addressLine2: text(draft.addressLine2),
            city: draft.city.trim(),
            locationName: draft.locationName.trim(),
            postalCode: draft.postalCode.trim(),
            regionName: text(draft.regionName),
          }
        : {}),
    },
  };
}
