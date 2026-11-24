import { groupServicesByDay, hasServiceEnded } from "./churches.services-week";
import type { UpcomingChurchService } from "./churches.types";

const service = (id: string, startsAt: string, extra: Partial<UpcomingChurchService> = {}): UpcomingChurchService => ({
  churchId: "church-1",
  churchName: "St. Mary",
  endsAt: null,
  id,
  serviceType: "mass",
  startsAt,
  timezone: "UTC",
  ...extra,
});

describe("groupServicesByDay", () => {
  const now = new Date(2026, 10, 25, 12, 0, 0);
  const iso = (day: number, hour: number) => new Date(2026, 10, day, hour, 0, 0).toISOString();
  const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  it("returns every day from yesterday through two weeks ahead, including empty days", () => {
    const sections = groupServicesByDay([], now);
    expect(sections).toHaveLength(16);
    expect(sections[0]!.dateKey).toBe("2026-11-24");
    expect(sections[1]!.dateKey).toBe("2026-11-25");
    expect(sections[15]!.dateKey).toBe("2026-12-09");
    expect(sections.every((section) => section.data.length === 0)).toBe(true);
  });

  it("buckets by day in time order, including yesterday's services", () => {
    const sections = groupServicesByDay(
      [
        service("late", iso(25, 18), { timezone: localZone }),
        service("early", iso(25, 8), { timezone: localZone }),
        service("past", iso(24, 9), { timezone: localZone, serviceType: "confession" }),
      ],
      now,
    );
    expect(sections[0]!.data.map((item) => item.id)).toEqual(["past"]);
    expect(sections[1]!.data.map((item) => item.id)).toEqual(["early", "late"]);
  });

  it("uses the church timezone for the calendar day", () => {
    // 2026-11-26 02:00 UTC is still Nov 25 evening in Chicago.
    const sections = groupServicesByDay(
      [service("evening", "2026-11-26T02:00:00.000Z", { timezone: "America/Chicago" })],
      now,
    );
    expect(sections.find((section) => section.dateKey === "2026-11-25")!.data).toHaveLength(1);
    expect(sections.find((section) => section.dateKey === "2026-11-26")!.data).toHaveLength(0);
  });

  it("filters by service type and ignores services outside the window", () => {
    const sections = groupServicesByDay(
      [
        service("mass", iso(25, 9), { timezone: localZone }),
        service("adoration", iso(25, 10), { serviceType: "adoration", timezone: localZone }),
        service("far", iso(30, 9) && "2027-03-01T10:00:00.000Z", { timezone: "UTC" }),
      ],
      now,
      "adoration",
    );
    expect(sections.flatMap((section) => section.data.map((item) => item.id))).toEqual(["adoration"]);
  });
});

describe("hasServiceEnded", () => {
  const now = new Date("2026-11-25T12:00:00.000Z");
  it("uses the end time, or one hour after start when missing", () => {
    expect(hasServiceEnded(service("a", "2026-11-25T10:00:00.000Z"), now)).toBe(true);
    expect(hasServiceEnded(service("b", "2026-11-25T11:30:00.000Z"), now)).toBe(false);
    expect(hasServiceEnded(service("c", "2026-11-25T11:00:00.000Z", { endsAt: "2026-11-25T13:00:00.000Z" }), now)).toBe(
      false,
    );
  });
});
