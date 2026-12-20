import type { ViewInstance } from "@/components/native-instances";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import type { Rect, TabBarSpec } from "@/components/navigation/tab-geometry";

import { TOUR_STEPS, type TourTargetId } from "./tour-steps";

const MEASURE_ATTEMPTS = 20;
const MEASURE_DELAY_MS = 75;
const MEASURE_TIMEOUT_MS = 250;

export type TourContextValue = {
  /** Index into `TOUR_STEPS`, or null while the tour is closed. */
  stepIndex: number | null;
  tabBarSpec: TabBarSpec | null;
  /** Ends the tour (finished or skipped). */
  finish: () => void;
  /** Measures a registered section in window coordinates, retrying while it mounts. Resolves null if it never appears. */
  measureTarget: (id: TourTargetId) => Promise<Rect | null>;
  next: () => void;
  /** Goes back one step; does nothing on the first one. */
  previous: () => void;
  registerTarget: (id: TourTargetId, node: ViewInstance | null) => void;
  setTabBarSpec: (spec: TabBarSpec | null) => void;
  start: () => void;
};

const noop = () => undefined;

/** Without a provider (tests, standalone screens) the tour is simply never active. */
export const TourContext = createContext<TourContextValue>({
  finish: noop,
  measureTarget: async () => null,
  next: noop,
  previous: noop,
  registerTarget: noop,
  setTabBarSpec: noop,
  start: noop,
  stepIndex: null,
  tabBarSpec: null,
});

/** Pauses between measurement attempts. */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Reads a node's rectangle in window coordinates; null when it is hidden or has no size yet. */
function measureNode(node: ViewInstance): Promise<Rect | null> {
  return new Promise((resolve) => {
    // A node that is detached or hidden may never call back, so each attempt gives up after a moment.
    const giveUp = setTimeout(() => resolve(null), MEASURE_TIMEOUT_MS);
    node.measureInWindow((x, y, width, height) => {
      clearTimeout(giveUp);
      resolve(width > 0 && height > 0 ? { height, width, x, y } : null);
    });
  });
}

export type TourProviderProps = {
  children: ReactNode;
  /** Called when the tour ends for any reason, so the caller can remember it was seen. */
  onFinish?: () => void;
};

/** Holds the guided tour's state, the registered on-screen sections, and the tab bar's layout. */
export function TourProvider({ children, onFinish }: TourProviderProps) {
  const [stepIndex, setStepIndex] = useState<number | null>(null);
  const [tabBarSpec, setTabBarSpecState] = useState<TabBarSpec | null>(null);
  const stepIndexRef = useRef<number | null>(null);
  const targetsRef = useRef(new Map<TourTargetId, ViewInstance>());
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const goTo = useCallback((index: number | null) => {
    stepIndexRef.current = index;
    setStepIndex(index);
  }, []);

  const start = useCallback(() => goTo(0), [goTo]);

  const finish = useCallback(() => {
    if (stepIndexRef.current === null) return;
    goTo(null);
    onFinishRef.current?.();
  }, [goTo]);

  const next = useCallback(() => {
    const current = stepIndexRef.current;
    if (current === null) return;
    if (current >= TOUR_STEPS.length - 1) finish();
    else goTo(current + 1);
  }, [finish, goTo]);

  const previous = useCallback(() => {
    const current = stepIndexRef.current;
    if (current !== null && current > 0) goTo(current - 1);
  }, [goTo]);

  const registerTarget = useCallback((id: TourTargetId, node: ViewInstance | null) => {
    if (node) targetsRef.current.set(id, node);
    else targetsRef.current.delete(id);
  }, []);

  const measureTarget = useCallback(async (id: TourTargetId) => {
    for (let attempt = 0; attempt < MEASURE_ATTEMPTS; attempt += 1) {
      const node = targetsRef.current.get(id);
      const rect = node ? await measureNode(node) : null;
      if (rect) return rect;
      await wait(MEASURE_DELAY_MS);
    }
    return null;
  }, []);

  const setTabBarSpec = useCallback((spec: TabBarSpec | null) => {
    // Layout publishes on every render; ignore identical values so state never loops.
    setTabBarSpecState((current) => (JSON.stringify(current) === JSON.stringify(spec) ? current : spec));
  }, []);

  const value = useMemo<TourContextValue>(
    () => ({ finish, measureTarget, next, previous, registerTarget, setTabBarSpec, start, stepIndex, tabBarSpec }),
    [finish, measureTarget, next, previous, registerTarget, setTabBarSpec, start, stepIndex, tabBarSpec],
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

/** Everything the overlay and layout need; screens should prefer `useGuideTour` and `useTourTarget`. */
export function useTourInternals(): TourContextValue {
  return useContext(TourContext);
}

/** Lets any screen start or query the tour, for example a "take the tour again" row. */
export function useGuideTour(): { isActive: boolean; start: () => void } {
  const { start, stepIndex } = useContext(TourContext);
  return { isActive: stepIndex !== null, start };
}

/** Marks a view as a spotlight-able section: `<View {...useTourTarget("tour-home")}>`. */
export function useTourTarget(id: TourTargetId): { collapsable: false; ref: (node: ViewInstance | null) => void } {
  const { registerTarget } = useContext(TourContext);
  const ref = useCallback((node: ViewInstance | null) => registerTarget(id, node), [id, registerTarget]);
  return { collapsable: false, ref };
}
