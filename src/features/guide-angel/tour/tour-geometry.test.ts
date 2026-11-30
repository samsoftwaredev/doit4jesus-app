import type { Rect } from "@/components/navigation/tab-geometry";

import { computeDimRects, inflateRect, placeGuide } from "./tour-geometry";

const screen = { height: 800, width: 400 };
const area = (rects: Rect[]) => rects.reduce((total, rect) => total + rect.width * rect.height, 0);
const overlaps = (first: Rect, second: Rect) =>
  first.x < second.x + second.width &&
  second.x < first.x + first.width &&
  first.y < second.y + second.height &&
  second.y < first.y + first.height;

describe("computeDimRects", () => {
  it("dims the whole screen when nothing is highlighted", () => {
    expect(computeDimRects(screen, [])).toEqual([{ height: 800, width: 400, x: 0, y: 0 }]);
  });

  it("leaves exactly the highlighted section and the tab bar bright", () => {
    const spotlight: Rect = { height: 200, width: 300, x: 50, y: 150 };
    const tabBar: Rect = { height: 64, width: 368, x: 16, y: 724 };

    const dim = computeDimRects(screen, [spotlight, tabBar]);

    expect(area(dim)).toBe(400 * 800 - 300 * 200 - 368 * 64);
    expect(dim.some((rect) => overlaps(rect, spotlight))).toBe(false);
    expect(dim.some((rect) => overlaps(rect, tabBar))).toBe(false);
    for (let first = 0; first < dim.length; first += 1) {
      for (let second = first + 1; second < dim.length; second += 1) {
        expect(overlaps(dim[first], dim[second])).toBe(false);
      }
    }
  });

  it("handles overlapping and off-screen holes without double counting", () => {
    const dim = computeDimRects(screen, [
      { height: 100, width: 100, x: 0, y: 0 },
      { height: 100, width: 100, x: 50, y: 50 },
      { height: 50, width: 50, x: 380, y: 780 },
    ]);

    expect(area(dim)).toBe(400 * 800 - (100 * 100 + 100 * 100 - 50 * 50) - 20 * 20);
  });

  it("keeps a desktop rail bright", () => {
    const dim = computeDimRects({ height: 900, width: 1280 }, [{ height: 900, width: 240, x: 0, y: 0 }]);
    expect(dim).toEqual([{ height: 900, width: 1040, x: 240, y: 0 }]);
  });
});

describe("inflateRect", () => {
  it("grows on every side but stays inside the screen", () => {
    expect(inflateRect({ height: 20, width: 20, x: 2, y: 790 }, 6, screen)).toEqual({
      height: 16,
      width: 28,
      x: 0,
      y: 784,
    });
  });
});

describe("placeGuide", () => {
  const guide = { height: 280, width: 340 };

  it("goes below a section near the top of the screen", () => {
    const placement = placeGuide({
      bottomLimit: 724,
      guide,
      screen,
      spotlight: { height: 120, width: 360, x: 20, y: 100 },
    });
    expect(placement.side).toBe("below");
    expect(placement.y).toBe(100 + 120 + 16);
    expect(placement.x).toBe(30);
  });

  it("goes above a section that sits low on the screen", () => {
    const placement = placeGuide({
      bottomLimit: 724,
      guide,
      screen,
      spotlight: { height: 120, width: 360, x: 20, y: 500 },
    });
    expect(placement.side).toBe("above");
    expect(placement.y).toBe(500 - 16 - 280);
  });

  it("centers in the free space when nothing is highlighted", () => {
    expect(placeGuide({ bottomLimit: 724, guide, screen, spotlight: null }).side).toBe("center");
  });

  it("uses the roomier side, kept on screen, when the section leaves no room on either side", () => {
    const tall = placeGuide({ bottomLimit: 724, guide, screen, spotlight: { height: 560, width: 360, x: 20, y: 70 } });
    expect(tall.side).toBe("below");
    expect(tall.y).toBe(724 - 16 - 280);

    const low = placeGuide({ bottomLimit: 724, guide, screen, spotlight: { height: 560, width: 360, x: 20, y: 140 } });
    expect(low.side).toBe("above");
    expect(low.y).toBe(0);
    expect(low.y + guide.height).toBeLessThanOrEqual(724);

    const nearBottom = placeGuide({
      bottomLimit: 724,
      guide,
      screen,
      spotlight: { height: 100, width: 360, x: 20, y: 300 },
    });
    expect(nearBottom.side).toBe("below");
  });

  it("centers in the area beside a desktop rail", () => {
    const placement = placeGuide({
      bottomLimit: 884,
      guide,
      leftLimit: 240,
      screen: { height: 900, width: 1280 },
      spotlight: null,
    });
    expect(placement.x).toBe(240 + (1280 - 240 - 340) / 2);
  });

  it("keeps a narrow screen's bubble inside the gutter", () => {
    const placement = placeGuide({
      bottomLimit: 600,
      guide: { height: 200, width: 400 },
      screen: { height: 700, width: 320 },
      spotlight: null,
    });
    expect(placement.x).toBe(16);
  });
});
