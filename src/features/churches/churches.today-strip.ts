import { hasServiceEnded } from "./churches.services-week";
import type { UpcomingChurchService } from "./churches.types";

export const TODAY_STRIP_MAX_CARDS = 7;
export const TODAY_STRIP_DAYS = 14;

export type TodayStripCard = {
  /** Services that start at exactly the same instant, shown side by side. */
  services: UpcomingChurchService[];
  startsAt: string;
};

/**
 * Builds the Home strip: Mass and Adoration only, services that have not ended, one card per distinct start time
 * in chronological order. Services starting at the same instant share a card. Returns at most `max` cards plus
 * whether more start times exist beyond them.
 */
export function buildTodayStripCards(
  services: UpcomingChurchService[],
  now: Date,
  max: number = TODAY_STRIP_MAX_CARDS,
): { cards: TodayStripCard[]; hasMore: boolean } {
  const groups = new Map<number, UpcomingChurchService[]>();
  for (const service of services) {
    if (service.serviceType === "confession" || hasServiceEnded(service, now)) continue;
    const instant = Date.parse(service.startsAt);
    if (Number.isNaN(instant)) continue;
    const group = groups.get(instant) ?? [];
    group.push(service);
    groups.set(instant, group);
  }
  const ordered = [...groups.entries()].sort(([left], [right]) => left - right);
  return {
    cards: ordered.slice(0, max).map(([, group]) => ({
      services: [...group].sort(
        (left, right) =>
          left.serviceType.localeCompare(right.serviceType) || left.churchName.localeCompare(right.churchName),
      ),
      startsAt: group[0]!.startsAt,
    })),
    hasMore: ordered.length > max,
  };
}
