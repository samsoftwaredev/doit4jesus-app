export const EVENT_AUDIENCES = [
  "all",
  "kids",
  "youth",
  "adults",
  "men",
  "women",
  "single",
  "married",
  "seniors",
] as const;
export const EVENT_TYPES = ["physical", "online", "hybrid"] as const;
export const EVENT_FREQUENCIES = ["once", "daily", "weekly", "monthly"] as const;

export type EventAudience = (typeof EVENT_AUDIENCES)[number];
export type EventType = (typeof EVENT_TYPES)[number];
export type EventFrequency = (typeof EVENT_FREQUENCIES)[number];
export type EventStatus = "pending" | "active" | "inactive" | "rejected";
export type EventUnavailableReason =
  | "deleted_by_host"
  | "removed_by_admin"
  | "cancelled"
  | "pending_update"
  | "pending_review"
  | "deadline_passed"
  | "ended";
/** Where the event stands in time, separate from its approval status. */
export type EventProgress = "scheduled" | "in_progress" | "ended" | "cancelled";

export type EventFaq = { question: string; answer: string };
export type EventLocation = {
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  regionName: string | null;
  postalCode: string | null;
};

export type CommunityEvent = {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  eventUrl: string | null;
  eventType: EventType;
  onlineUrl: string | null;
  location: EventLocation | null;
  church: { id: string; name: string | null } | null;
  diocese: { id: string; name: string | null } | null;
  hostName: string | null;
  priceCents: number;
  faq: EventFaq[];
  timezone: string;
  startsAt: string;
  nextStartsAt: string;
  frequency: EventFrequency;
  interval: number;
  weekdays: number[];
  seriesEndsOn: string | null;
  durationMinutes: number | null;
  deadline: string | null;
  capacity: number | null;
  audiences: EventAudience[];
  attendeeCount: number;
  hasEnded: boolean;
  eventStatus: EventProgress;
  cancelReason: string | null;
  /** Local dates (YYYY-MM-DD) the host has called off. */
  skippedDates: string[];
  /** True even when onlineUrl is withheld until the reader signs up. */
  hasOnlineLink: boolean;
  distanceMiles: number | null;
  unavailableReason: EventUnavailableReason | null;
  /** Present only for the host. */
  status?: EventStatus;
  removalReason?: string | null;
};

export type EventDetail =
  | (CommunityEvent & { redacted: false; isHost: boolean; isAttending: boolean; upcomingDates: string[] })
  | {
      redacted: true;
      id: string;
      title: string | null;
      unavailableReason: EventUnavailableReason;
      removalReason: string | null;
    };

export type CommunityEvents = { scope: "local" | "national"; events: CommunityEvent[] };

export type CommunityFilters = {
  audiences?: EventAudience[];
  from?: string;
  to?: string;
  maxMiles?: number;
  maxPriceCents?: number;
};

export type EventAttendee = { userId: string; displayName: string | null; avatarUrl: string | null };

/** The create and replace payload accepted by the events API. */
export type EventInput = {
  title: string;
  description: string;
  imageUrl: string | null;
  eventUrl: string | null;
  eventType: EventType;
  onlineUrl: string | null;
  churchId: string | null;
  dioceseId: string | null;
  locationName?: string;
  addressLine1?: string;
  addressLine2?: string | null;
  city?: string;
  regionName?: string | null;
  postalCode?: string | null;
  timezone: string;
  startsAt: string;
  durationMinutes: number | null;
  frequency: EventFrequency;
  interval: number;
  weekdays: number[];
  seriesEndsOn: string | null;
  deadline: string | null;
  capacity: number | null;
  priceCents: number;
  faq: EventFaq[];
  audiences: EventAudience[];
};
