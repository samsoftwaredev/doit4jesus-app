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
