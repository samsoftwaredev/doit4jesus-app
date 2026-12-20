import type { ViewInstance } from "@/components/native-instances";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Pressable, Text } from "react-native";

import { TourProvider, useGuideTour, useTourInternals, useTourTarget } from "./TourContext";
import { TOUR_STEPS } from "./tour-steps";

type MeasureCallback = (x: number, y: number, width: number, height: number) => void;

/** Minimal stand-in for a native view that reports a rectangle through `measureInWindow`. */
function fakeNode(results: [number, number, number, number][]): ViewInstance {
  let call = 0;
  return {
    measureInWindow: (callback: MeasureCallback) => {
      const [x, y, width, height] = results[Math.min(call, results.length - 1)];
      call += 1;
      callback(x, y, width, height);
    },
  } as unknown as ViewInstance;
}

function wrapper(onFinish?: () => void) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <TourProvider onFinish={onFinish}>{children}</TourProvider>;
  };
}

describe("TourProvider", () => {
  it("is closed by default and a no-op without a provider", async () => {
    const { result } = await renderHook(() => useGuideTour());
    expect(result.current.isActive).toBe(false);
    expect(() => result.current.start()).not.toThrow();
  });

  it("walks every step in order, then finishes and reports it once", async () => {
    const onFinish = jest.fn();
    const { result } = await renderHook(() => ({ guide: useGuideTour(), tour: useTourInternals() }), {
      wrapper: wrapper(onFinish),
    });

    expect(result.current.tour.stepIndex).toBeNull();
    await act(async () => result.current.guide.start());
    expect(result.current.tour.stepIndex).toBe(0);
    expect(result.current.guide.isActive).toBe(true);

    for (let index = 1; index < TOUR_STEPS.length; index += 1) {
      await act(async () => result.current.tour.next());
      expect(result.current.tour.stepIndex).toBe(index);
    }
    expect(onFinish).not.toHaveBeenCalled();

    await act(async () => result.current.tour.next());
    expect(result.current.tour.stepIndex).toBeNull();
    expect(onFinish).toHaveBeenCalledTimes(1);

    await act(async () => result.current.tour.finish());
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("steps back, but not before the first step", async () => {
    const { result } = await renderHook(() => useTourInternals(), { wrapper: wrapper() });

    await act(async () => result.current.start());
    await act(async () => result.current.previous());
    expect(result.current.stepIndex).toBe(0);

    await act(async () => result.current.next());
    await act(async () => result.current.previous());
    expect(result.current.stepIndex).toBe(0);
  });

  it("lets the user skip from any step", async () => {
    const onFinish = jest.fn();
    const { result } = await renderHook(() => useTourInternals(), { wrapper: wrapper(onFinish) });

    await act(async () => result.current.start());
    await act(async () => result.current.next());
    await act(async () => result.current.finish());

    expect(result.current.stepIndex).toBeNull();
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("hands a section its target props and tolerates a test renderer without native nodes", async () => {
    function Section() {
      const target = useTourTarget("tour-rosary");
      const { measureTarget } = useTourInternals();
      return (
        <>
          <Text ref={(node) => target.ref(node as unknown as ViewInstance | null)}>section</Text>
          <Pressable accessibilityLabel="measure" onPress={() => void measureTarget("tour-rosary")} />
        </>
      );
    }
    await render(<Section />, { wrapper: wrapper() });
    expect(screen.getByText("section")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("measure"));
  });

  describe("measureTarget", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("returns the rectangle once the section has size, retrying while it is still zero-sized", async () => {
      const { result } = await renderHook(() => useTourInternals(), { wrapper: wrapper() });
      await act(async () =>
        result.current.registerTarget(
          "tour-mass",
          fakeNode([
            [0, 0, 0, 0],
            [10, 20, 300, 120],
          ]),
        ),
      );

      const measured = result.current.measureTarget("tour-mass");
      await act(async () => {
        await jest.advanceTimersByTimeAsync(200);
      });

      await expect(measured).resolves.toEqual({ height: 120, width: 300, x: 10, y: 20 });
    });

    it("gives up with null when the section never appears", async () => {
      const { result } = await renderHook(() => useTourInternals(), { wrapper: wrapper() });

      const measured = result.current.measureTarget("tour-community");
      await act(async () => {
        await jest.advanceTimersByTimeAsync(3000);
      });

      await expect(measured).resolves.toBeNull();
    });

    it("stops measuring a section after it unmounts", async () => {
      const { result } = await renderHook(() => useTourInternals(), { wrapper: wrapper() });
      await act(async () => result.current.registerTarget("tour-home", fakeNode([[1, 2, 3, 4]])));
      await act(async () => result.current.registerTarget("tour-home", null));

      const measured = result.current.measureTarget("tour-home");
      await act(async () => {
        await jest.advanceTimersByTimeAsync(3000);
      });

      await expect(measured).resolves.toBeNull();
    });
  });
});
