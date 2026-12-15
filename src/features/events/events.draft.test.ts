import { blankEventDraft, draftFromEvent, toEventInput } from "./events.draft";
import { toZonedParts, zonedToIso } from "./events.format";
import type { CommunityEvent } from "./events.types";

const valid = {
  ...blankEventDraft("America/Chicago"),
  addressLine1: "1 Main St",
  city: "Austin",
  date: "2027-03-06",
  description: "A day of prayer.",
  locationName: "Retreat house",
  postalCode: "78701",
  time: "18:30",
  title: "Retreat",
};

describe("event times", () => {
  it("converts wall-clock time in a zone across daylight saving", () => {
    expect(zonedToIso("2027-03-13", "18:00", "America/Chicago")).toBe("2027-03-14T00:00:00.000Z");
    expect(zonedToIso("2027-03-15", "18:00", "America/Chicago")).toBe("2027-03-15T23:00:00.000Z");
    expect(toZonedParts("2027-03-15T23:00:00.000Z", "America/Chicago")).toEqual({ date: "2027-03-15", time: "18:00" });
  });

  it("rejects times that do not exist", () => {
    expect(zonedToIso("2027-03-14", "02:30", "America/Chicago")).toBeNull();
    expect(zonedToIso("2027-13-01", "10:00", "America/Chicago")).toBeNull();
  });
});

describe("toEventInput", () => {
  it("builds the payload with cents, minutes and an address", () => {
    const result = toEventInput({ ...valid, durationUnit: "days", durationValue: "7", price: "12.50" });
    expect(result).toEqual({
      input: expect.objectContaining({
        durationMinutes: 10_080,
        postalCode: "78701",
        priceCents: 1250,
        startsAt: "2027-03-07T00:30:00.000Z",
        weekdays: [],
      }),
    });
  });

  it("leaves the address to the church", () => {
    const result = toEventInput({ ...valid, addressLine1: "", church: { id: "c1", name: "St. Mary" } });
    expect("input" in result && result.input).not.toHaveProperty("addressLine1");
  });

  it.each([
    [{ title: " " }, "required"],
    [{ eventType: "online" as const }, "onlineUrl"],
    [{ postalCode: "7870" }, "address"],
    [{ time: "6pm" }, "dateTime"],
    [{ durationUnit: "minutes" as const, durationValue: "14" }, "duration"],
    [{ price: "1001" }, "price"],
    [{ capacity: "0" }, "capacity"],
    [{ deadlineDate: "2027-03-07" }, "deadline"],
    [{ audiences: [] }, "audiences"],
  ])("reports %j as %s", (change, error) => {
    expect(toEventInput({ ...valid, ...change })).toEqual({ error });
  });

  it("round-trips an existing event into the form", () => {
    const draft = draftFromEvent({
      audiences: ["all"],
      capacity: null,
      church: null,
      deadline: null,
      description: "A day of prayer.",
      diocese: null,
      durationMinutes: 90,
      eventType: "online",
      eventUrl: null,
      faq: [],
      frequency: "once",
      imageUrl: null,
      interval: 1,
      location: null,
      onlineUrl: "https://example.com/live",
      priceCents: 500,
      seriesEndsOn: null,
      startsAt: "2027-03-07T00:30:00.000Z",
      timezone: "America/Chicago",
      title: "Retreat",
      weekdays: [],
    } as unknown as CommunityEvent);
    expect(draft).toMatchObject({
      date: "2027-03-06",
      durationUnit: "minutes",
      durationValue: "90",
      price: "5",
      time: "18:30",
    });
  });
});
