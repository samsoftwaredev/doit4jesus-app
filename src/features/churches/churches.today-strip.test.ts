import { buildTodayStripCards } from "./churches.today-strip";
import type { UpcomingChurchService } from "./churches.types";

const make = (id: string, startsAt: string, extra: Partial<UpcomingChurchService> = {}): UpcomingChurchService => ({
  churchId: "c1",
  churchName: "St. Mary",
  endsAt: null,
  id,
  serviceType: "mass",
  startsAt,
  timezone: "UTC",
  ...extra,
});
const now = new Date("2026-11-25T12:00:00.000Z");

describe("buildTodayStripCards", () => {
  it("excludes confession and services that already ended, in time order", () => {
    const { cards } = buildTodayStripCards(
      [
        make("late", "2026-11-25T18:00:00.000Z"),
        make("conf", "2026-11-25T13:00:00.000Z", { serviceType: "confession" }),
        make("past", "2026-11-25T09:00:00.000Z"),
        make("soon", "2026-11-25T15:00:00.000Z", { serviceType: "adoration" }),
      ],
      now,
    );
    expect(cards.map((card) => card.services[0]!.id)).toEqual(["soon", "late"]);
  });

  it("puts services starting at the same time on one card", () => {
    const { cards } = buildTodayStripCards(
      [
        make("a", "2026-11-25T15:00:00.000Z", { churchName: "B Church", churchId: "c2" }),
        make("b", "2026-11-25T15:00:00.000Z", { serviceType: "adoration" }),
        make("c", "2026-11-25T16:00:00.000Z"),
      ],
      now,
    );
    expect(cards).toHaveLength(2);
    expect(cards[0]!.services.map((service) => service.id)).toEqual(["b", "a"]);
  });

  it("caps at seven cards and reports more", () => {
    const services = Array.from({ length: 9 }, (_, index) =>
      make(`s${index}`, `2026-11-26T${String(8 + index).padStart(2, "0")}:00:00.000Z`),
    );
    const result = buildTodayStripCards(services, now);
    expect(result.cards).toHaveLength(7);
    expect(result.hasMore).toBe(true);
    expect(buildTodayStripCards(services.slice(0, 7), now).hasMore).toBe(false);
  });
});
