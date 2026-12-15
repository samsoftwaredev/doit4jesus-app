import { getSupabaseAccessToken } from "@/lib/supabase";

import type {
  CommunityEvent,
  CommunityEvents,
  CommunityFilters,
  EventAttendee,
  EventDetail,
  EventInput,
} from "./events.types";

export class EventApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    /** Stable server code such as EVENT_FULL, when there is one. */
    public readonly reason: string | null = null,
  ) {
    super(message);
    this.name = "EventApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) throw new Error("Set EXPO_PUBLIC_API_URL before using events.");
  const response = await fetch(`${apiUrl.replace(/\/$/u, "")}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${await getSupabaseAccessToken()}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  if (response.status === 204) return null;
  const payload = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const error = isRecord(payload) && isRecord(payload.error) ? payload.error : {};
    const details = isRecord(error.details) ? error.details : {};
    throw new EventApiError(
      typeof error.message === "string" ? error.message : `Unable to complete the event request (${response.status}).`,
      response.status,
      typeof details.reason === "string" ? details.reason : null,
    );
  }
  return isRecord(payload) ? payload.data : null;
}

function parseEvent(value: unknown): CommunityEvent {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    typeof value.nextStartsAt !== "string" ||
    typeof value.timezone !== "string" ||
    !Array.isArray(value.audiences) ||
    !Array.isArray(value.faq)
  ) {
    throw new Error("The events endpoint returned an invalid event.");
  }
  return value as CommunityEvent;
}

function parseEvents(value: unknown): CommunityEvent[] {
  if (!Array.isArray(value)) throw new Error("The events endpoint returned an unexpected response.");
  return value.map(parseEvent);
}

function parseDetail(value: unknown): EventDetail {
  if (!isRecord(value)) throw new Error("The events endpoint returned an unexpected response.");
  if (value.redacted === true) return value as EventDetail;
  return parseEvent(value) as EventDetail;
}

export async function getCommunityEvents(filters: CommunityFilters = {}): Promise<CommunityEvents> {
  const query = Object.entries(filters)
    .filter(([, value]) => value !== undefined && String(value) !== "")
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join("&");
  const data = await request(`/api/v1/events/community${query ? `?${query}` : ""}`);
  if (!isRecord(data) || (data.scope !== "local" && data.scope !== "national")) {
    throw new Error("The events endpoint returned an unexpected response.");
  }
  return { scope: data.scope, events: parseEvents(data.events) };
}

/** Next occurrences of events at the user's followed churches. */
export async function getFollowedChurchEvents(days: number): Promise<CommunityEvent[]> {
  return parseEvents(await request(`/api/v1/me/church-events/upcoming?days=${days}`));
}

export async function getMyEvents(): Promise<CommunityEvent[]> {
  return parseEvents(await request("/api/v1/me/events?status=all&limit=100"));
}

export async function getEvent(eventId: string): Promise<EventDetail> {
  return parseDetail(await request(`/api/v1/events/${encodeURIComponent(eventId)}`));
}

export async function saveEvent(eventId: string | null, input: EventInput): Promise<EventDetail> {
  return parseDetail(
    await request(eventId ? `/api/v1/events/${encodeURIComponent(eventId)}` : "/api/v1/events", {
      body: JSON.stringify(input),
      method: eventId ? "PATCH" : "POST",
    }),
  );
}

export async function deleteEvent(eventId: string): Promise<void> {
  await request(`/api/v1/events/${encodeURIComponent(eventId)}`, { method: "DELETE" });
}

export async function setEventAttendance(eventId: string, attending: boolean): Promise<void> {
  await request(`/api/v1/events/${encodeURIComponent(eventId)}/attendance`, {
    method: attending ? "POST" : "DELETE",
  });
}

export async function getChurchEvents(churchId: string): Promise<CommunityEvent[]> {
  return parseEvents(await request(`/api/v1/churches/${encodeURIComponent(churchId)}/events`));
}

export async function cancelEvent(eventId: string, reason: string): Promise<void> {
  await request(`/api/v1/events/${encodeURIComponent(eventId)}/cancel`, {
    body: JSON.stringify({ reason: reason.trim() || null }),
    method: "POST",
  });
}

export async function setEventDateSkipped(eventId: string, date: string, skipped: boolean): Promise<void> {
  await request(`/api/v1/events/${encodeURIComponent(eventId)}/skipped-dates`, {
    body: JSON.stringify({ date }),
    method: skipped ? "POST" : "DELETE",
  });
}

/** The people coming; the server allows only the host and administrators. */
export async function getEventAttendees(eventId: string): Promise<EventAttendee[]> {
  const data = await request(`/api/v1/events/${encodeURIComponent(eventId)}/attendees`);
  if (!Array.isArray(data)) throw new Error("The events endpoint returned an unexpected response.");
  return data as EventAttendee[];
}
