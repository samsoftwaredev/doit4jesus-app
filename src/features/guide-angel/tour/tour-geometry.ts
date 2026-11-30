import type { Rect } from "@/components/navigation/tab-geometry";

export type Size = { height: number; width: number };

/** Space kept between Gabi's bubble and the screen edge or the highlighted section. */
export const TOUR_GUTTER = 16;

/** Grows a rectangle on every side, never past the screen. */
export function inflateRect(rect: Rect, amount: number, screen: Size): Rect {
  const x = Math.max(rect.x - amount, 0);
  const y = Math.max(rect.y - amount, 0);
  return {
    height: Math.min(rect.y + rect.height + amount, screen.height) - y,
    width: Math.min(rect.x + rect.width + amount, screen.width) - x,
    x,
    y,
  };
}

/**
 * Returns the dimmed area as plain rectangles: the whole screen minus the bright `holes`
 * (the highlighted section and the tab bar). Works by slicing the screen into horizontal bands
 * at every hole edge and keeping the horizontal gaps between holes in each band.
 */
export function computeDimRects(screen: Size, holes: Rect[]): Rect[] {
  const clipped = holes
    .map((hole) => ({
      bottom: Math.min(hole.y + hole.height, screen.height),
      left: Math.max(hole.x, 0),
      right: Math.min(hole.x + hole.width, screen.width),
      top: Math.max(hole.y, 0),
    }))
    .filter((hole) => hole.right > hole.left && hole.bottom > hole.top);

  const edges = Array.from(new Set([0, screen.height, ...clipped.flatMap((hole) => [hole.top, hole.bottom])])).sort(
    (first, second) => first - second,
  );
  const dim: Rect[] = [];

  for (let index = 0; index < edges.length - 1; index += 1) {
    const top = edges[index];
    const bottom = edges[index + 1];
    if (bottom <= top) continue;

    const covered = clipped
      .filter((hole) => hole.top < bottom && hole.bottom > top)
      .map((hole) => [hole.left, hole.right] as const)
      .sort((first, second) => first[0] - second[0]);

    let cursor = 0;
    for (const [left, right] of covered) {
      if (left > cursor) dim.push({ height: bottom - top, width: left - cursor, x: cursor, y: top });
      cursor = Math.max(cursor, right);
    }
    if (cursor < screen.width) dim.push({ height: bottom - top, width: screen.width - cursor, x: cursor, y: top });
  }

  return dim;
}

export type GuidePlacement = { side: "above" | "below" | "center"; x: number; y: number };

/**
 * Chooses where Gabi and his bubble go: below the highlighted section when there is room above the tab bar,
 * otherwise above it, otherwise on whichever side has more room. With nothing highlighted he is centered. `bottomLimit` is the top edge of the always-visible tab bar.
 */
export function placeGuide({
  bottomLimit,
  guide,
  leftLimit = 0,
  screen,
  spotlight,
  topLimit = 0,
}: {
  bottomLimit: number;
  guide: Size;
  /** Left edge of the usable area, for example the right side of a desktop rail. */
  leftLimit?: number;
  screen: Size;
  spotlight: Rect | null;
  topLimit?: number;
}): GuidePlacement {
  const minX = leftLimit + TOUR_GUTTER;
  const maxX = Math.max(screen.width - guide.width - TOUR_GUTTER, minX);
  const x = Math.min(Math.max(leftLimit + (screen.width - leftLimit - guide.width) / 2, minX), maxX);
  const centerY = Math.max(topLimit, topLimit + (bottomLimit - topLimit - guide.height) / 2);
  if (!spotlight) return { side: "center", x, y: centerY };

  const belowY = spotlight.y + spotlight.height + TOUR_GUTTER;
  const aboveY = spotlight.y - TOUR_GUTTER - guide.height;
  if (belowY + guide.height <= bottomLimit - TOUR_GUTTER) return { side: "below", x, y: belowY };
  if (aboveY >= topLimit + TOUR_GUTTER) return { side: "above", x, y: aboveY };

  // Cramped screen: use whichever side has more room and slide Gabi inside the limits, even if he covers some of the card.
  const roomBelow = bottomLimit - belowY;
  const roomAbove = spotlight.y - TOUR_GUTTER - topLimit;
  const lowestY = Math.max(bottomLimit - TOUR_GUTTER - guide.height, topLimit);
  if (roomBelow >= roomAbove) return { side: "below", x, y: Math.min(Math.max(belowY, topLimit), lowestY) };
  return { side: "above", x, y: Math.min(Math.max(aboveY, topLimit), lowestY) };
}
