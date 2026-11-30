import type { GuidePose } from "../angel-animation";

export type TourStepKey = "welcome" | "home" | "rosary" | "mass" | "community" | "profile" | "done";

export type TourStep = {
  key: TourStepKey;
  pose: GuidePose;
  /** Tab route to open for this step. */
  route: "/home" | "/prayer" | "/mass" | "/community" | "/profile";
  /** Index of the tab button to ring, or null for the centered welcome and goodbye. */
  tabIndex: number | null;
  /** Id of the on-screen section to spotlight, or null when nothing is highlighted. */
  targetId: TourTargetId | null;
};

export type TourTargetId = "tour-home" | "tour-rosary" | "tour-mass" | "tour-community" | "tour-profile";

/** The tour in order: welcome, one stop per tab (open the tab, spotlight its main section), then goodbye. */
export const TOUR_STEPS: readonly TourStep[] = [
  { key: "welcome", pose: "wave", route: "/home", tabIndex: null, targetId: null },
  { key: "home", pose: "point", route: "/home", tabIndex: 0, targetId: "tour-home" },
  { key: "rosary", pose: "point", route: "/prayer", tabIndex: 1, targetId: "tour-rosary" },
  { key: "mass", pose: "point", route: "/mass", tabIndex: 2, targetId: "tour-mass" },
  { key: "community", pose: "point", route: "/community", tabIndex: 3, targetId: "tour-community" },
  { key: "profile", pose: "point", route: "/profile", tabIndex: 4, targetId: "tour-profile" },
  { key: "done", pose: "cheer", route: "/home", tabIndex: null, targetId: null },
];
