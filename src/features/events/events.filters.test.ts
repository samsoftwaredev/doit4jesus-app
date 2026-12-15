import { eventIdFromUrl } from "./PendingEventLink";
import { directionsUrl } from "./events.format";
import { NO_FILTERS, toCommunityFilters } from "./events.filters";
import type { CommunityEvent } from "./events.types";

describe("event browse filters", () => {
  const now = Date.parse("2027-03-06T18:00:00Z");

  it("sends nothing until something is chosen", () => {
    expect(toCommunityFilters(NO_FILTERS, now)).toEqual({});
  });

  it("converts choices to the API query", () => {
    const query = toCommunityFilters(
      { ...NO_FILTERS, audiences: ["youth"], maxMiles: 25, maxPrice: 0, when: "thisWeek" },
      now,
    );
    expect(query).toEqual({ audiences: ["youth"], maxMiles: 25, maxPriceCents: 0, to: expect.any(String) });
    expect(Date.parse(query.to!) - now).toBeLessThanOrEqual(8 * 86_400_000);
  });

  it("ignores a half-typed custom date", () => {
    expect(toCommunityFilters({ ...NO_FILTERS, from: "2027-0", when: "custom" }, now)).toEqual({});
  });
});

describe("shared event links", () => {
  it("reads the event id from web and app links only", () => {
    const id = "0f8b6f4a-1111-4222-8333-444455556666";
    expect(eventIdFromUrl(`https://www.doitforjesus.com/events/${id}`)).toBe(id);
    expect(eventIdFromUrl(`doit4jesus:///events/${id}?x=1`)).toBe(id);
    expect(eventIdFromUrl("https://www.doitforjesus.com/events/mine")).toBeNull();
    expect(eventIdFromUrl(null)).toBeNull();
  });

  it("builds directions for the platform's maps app", () => {
    const event = {
      location: { addressLine1: "1 Main St", city: "Austin", regionName: "TX", postalCode: "78701" },
    } as CommunityEvent;
    expect(directionsUrl(event, "ios")).toContain("maps.apple.com/?daddr=1%20Main%20St");
    expect(directionsUrl(event, "android")).toContain("google.com/maps/dir");
    expect(directionsUrl({ location: null } as CommunityEvent, "ios")).toBeNull();
  });
});
