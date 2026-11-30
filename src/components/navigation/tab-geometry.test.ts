import { getTabBarGeometry, type TabBarSpec } from "./tab-geometry";

const pill: TabBarSpec = {
  barHeight: 64,
  bottomMargin: 12,
  gutter: 16,
  isDesktop: false,
  itemHeight: 56,
  railPaddingHorizontal: 12,
  railPaddingTop: 20,
  sidebarWidth: 240,
  tabCount: 5,
};

describe("getTabBarGeometry", () => {
  it("lays five equal slots across the floating pill at the bottom of the screen", () => {
    const { bar, slots } = getTabBarGeometry(pill, { height: 800, width: 400 });

    expect(bar).toEqual({ height: 64, width: 368, x: 16, y: 724 });
    expect(slots).toHaveLength(5);
    expect(slots[0]).toEqual({ height: 64, width: 73.6, x: 16, y: 724 });
    expect(slots[4].x + slots[4].width).toBeCloseTo(bar.x + bar.width);
    for (let index = 1; index < slots.length; index += 1) {
      expect(slots[index].x).toBeCloseTo(slots[index - 1].x + slots[index - 1].width);
    }
  });

  it("stacks the tabs down the left rail on desktop", () => {
    const { bar, slots } = getTabBarGeometry({ ...pill, isDesktop: true }, { height: 900, width: 1280 });

    expect(bar).toEqual({ height: 900, width: 240, x: 0, y: 0 });
    expect(slots[0]).toEqual({ height: 56, width: 216, x: 12, y: 20 });
    expect(slots[3].y).toBe(20 + 3 * 56);
    expect(slots.every((slot) => slot.x + slot.width <= bar.width)).toBe(true);
  });

  it("never returns a negative width on a tiny screen", () => {
    expect(getTabBarGeometry(pill, { height: 200, width: 10 }).bar.width).toBe(0);
  });
});
