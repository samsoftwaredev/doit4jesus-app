export type Rect = { height: number; width: number; x: number; y: number };

/** Layout numbers `ResponsiveTabs` uses, enough to recompute where each tab button sits. */
export type TabBarSpec = {
  /** Height of the floating pill (phones and tablets). */
  barHeight: number;
  /** Distance between the pill and the bottom of the screen. */
  bottomMargin: number;
  /** Left and right margin of the floating pill. */
  gutter: number;
  isDesktop: boolean;
  /** Height of one tab item in the desktop rail. */
  itemHeight: number;
  railPaddingHorizontal: number;
  railPaddingTop: number;
  sidebarWidth: number;
  tabCount: number;
};

export type TabBarGeometry = {
  /** The visible tab bar surface (pill or side rail). */
  bar: Rect;
  /** One rectangle per tab, in tab order. */
  slots: Rect[];
};

/** Derives the tab bar and each tab button's rectangle from the layout spec and the container size. */
export function getTabBarGeometry(spec: TabBarSpec, screen: { height: number; width: number }): TabBarGeometry {
  if (spec.isDesktop) {
    return {
      bar: { height: screen.height, width: spec.sidebarWidth, x: 0, y: 0 },
      slots: Array.from({ length: spec.tabCount }, (_, index) => ({
        height: spec.itemHeight,
        width: spec.sidebarWidth - spec.railPaddingHorizontal * 2,
        x: spec.railPaddingHorizontal,
        y: spec.railPaddingTop + index * spec.itemHeight,
      })),
    };
  }

  const bar: Rect = {
    height: spec.barHeight,
    width: Math.max(screen.width - spec.gutter * 2, 0),
    x: spec.gutter,
    y: screen.height - spec.bottomMargin - spec.barHeight,
  };
  const slotWidth = bar.width / spec.tabCount;
  return {
    bar,
    slots: Array.from({ length: spec.tabCount }, (_, index) => ({
      height: bar.height,
      width: slotWidth,
      x: bar.x + index * slotWidth,
      y: bar.y,
    })),
  };
}
