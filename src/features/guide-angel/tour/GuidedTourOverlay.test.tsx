import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import type { TabBarSpec } from "@/components/navigation/tab-geometry";
import { i18n } from "@/localization";

import { GuidedTourOverlay } from "./GuidedTourOverlay";
import { TourContext, type TourContextValue } from "./TourContext";
import { TOUR_STEPS } from "./tour-steps";

const mockNavigate = jest.fn();

jest.mock("expo-router", () => ({ useRouter: () => ({ navigate: mockNavigate }) }));
jest.mock("../GuideAngel", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { GuideAngel: ({ pose }: { pose: string }) => <View testID={`tour-angel-${pose}`} /> };
});

const tabBarSpec: TabBarSpec = {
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

const next = jest.fn();
const finish = jest.fn();
const previous = jest.fn();
const measureTarget = jest.fn();

function value(stepIndex: number | null, overrides: Partial<TourContextValue> = {}): TourContextValue {
  return {
    finish,
    measureTarget,
    next,
    previous,
    registerTarget: jest.fn(),
    setTabBarSpec: jest.fn(),
    start: jest.fn(),
    stepIndex,
    tabBarSpec,
    ...overrides,
  };
}

async function renderTour(stepIndex: number | null, overrides: Partial<TourContextValue> = {}) {
  const wrap = ({ children }: { children: ReactNode }) => (
    <TourContext.Provider value={value(stepIndex, overrides)}>{children}</TourContext.Provider>
  );
  const rendered = await render(<GuidedTourOverlay />, { wrapper: wrap });
  if (stepIndex !== null) {
    await fireEvent(screen.getByTestId("guided-tour"), "layout", {
      nativeEvent: { layout: { height: 800, width: 400, x: 0, y: 0 } },
    });
  }
  return rendered;
}

const stepIndexOf = (key: string) => TOUR_STEPS.findIndex((step) => step.key === key);

describe("GuidedTourOverlay", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    measureTarget.mockResolvedValue({ height: 160, width: 360, x: 20, y: 120 });
    await i18n.changeLanguage("en");
  });

  it("renders nothing while the tour is closed", async () => {
    await renderTour(null);

    expect(screen.queryByTestId("guided-tour")).toBeNull();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("opens with a centered welcome: no spotlight, no tab ring, and a full-screen dim", async () => {
    await renderTour(0);

    expect(screen.getByRole("header", { name: "Welcome aboard!" })).toBeTruthy();
    expect(screen.getByText(/show you what each section is for/)).toBeTruthy();
    expect(screen.getByTestId("tour-angel-wave")).toBeTruthy();
    expect(screen.queryByTestId("guided-tour-spotlight")).toBeNull();
    expect(screen.queryByTestId("guided-tour-tab-ring")).toBeNull();
    expect(measureTarget).not.toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith("/home");

    await fireEvent.press(screen.getByText("Next"));
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("opens the Rosary tab, spotlights its section, and rings the Rosary tab button", async () => {
    await renderTour(stepIndexOf("rosary"));

    expect(mockNavigate).toHaveBeenCalledWith("/prayer");
    expect(measureTarget).toHaveBeenCalledWith("tour-rosary");
    expect(screen.getByRole("header", { name: "Rosary" })).toBeTruthy();
    expect(screen.getByText(/Choose any mystery to pray/)).toBeTruthy();
    expect(screen.getByTestId("tour-angel-point")).toBeTruthy();
    expect(await screen.findByTestId("guided-tour-spotlight")).toBeTruthy();

    const ring = screen.getByTestId("guided-tour-tab-ring");
    const flattened = Object.assign({}, ...[ring.props.style].flat(2).filter(Boolean));
    // The second of five slots across a 368px pill that starts at x = 16, widened by the ring padding.
    expect(flattened.left).toBeCloseTo(16 + 73.6 - 4);
    expect(flattened.top).toBe(800 - 12 - 64 - 4);
  });

  it.each([
    ["home", "/home", "tour-home"],
    ["mass", "/mass", "tour-mass"],
    ["community", "/community", "tour-community"],
    ["profile", "/profile", "tour-profile"],
  ])("opens %s and spotlights %s", async (key, route, target) => {
    await renderTour(stepIndexOf(key));

    expect(mockNavigate).toHaveBeenCalledWith(route);
    expect(measureTarget).toHaveBeenCalledWith(target);
    await waitFor(() => expect(screen.getByTestId("guided-tour-spotlight")).toBeTruthy());
  });

  it("still explains the section when its card can't be found", async () => {
    measureTarget.mockResolvedValue(null);

    await renderTour(stepIndexOf("mass"));

    expect(screen.getByRole("header", { name: "Mass" })).toBeTruthy();
    expect(screen.getByTestId("guided-tour-tab-ring")).toBeTruthy();
    expect(screen.queryByTestId("guided-tour-spotlight")).toBeNull();
    await act(async () => undefined);
    expect(screen.queryByTestId("guided-tour-spotlight")).toBeNull();
  });

  it("ignores a card that is scrolled completely out of view", async () => {
    measureTarget.mockResolvedValue({ height: 100, width: 360, x: 20, y: 1200 });

    await renderTour(stepIndexOf("profile"));
    await act(async () => undefined);

    expect(screen.queryByTestId("guided-tour-spotlight")).toBeNull();
  });

  it("skips from the middle of the tour", async () => {
    await renderTour(stepIndexOf("mass"));

    await fireEvent.press(screen.getByRole("button", { name: "Skip tour" }));

    expect(finish).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
  });

  it("ends on a cheering goodbye whose button finishes the tour and has no close button", async () => {
    await renderTour(TOUR_STEPS.length - 1);

    expect(screen.getByRole("header", { name: "You're all set!" })).toBeTruthy();
    expect(screen.getByTestId("tour-angel-cheer")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Skip tour" })).toBeNull();
    expect(screen.queryByTestId("guided-tour-tab-ring")).toBeNull();

    await fireEvent.press(screen.getByText("Let's go!"));
    expect(finish).toHaveBeenCalledTimes(1);
  });

  it("goes back with Previous, which is disabled on the first step", async () => {
    await renderTour(stepIndexOf("mass"));
    await fireEvent.press(screen.getByRole("button", { name: "Previous" }));
    expect(previous).toHaveBeenCalledTimes(1);
  });

  it("disables Previous on the welcome step", async () => {
    await renderTour(0);
    expect(screen.getByRole("button", { name: "Previous" }).props.accessibilityState.disabled).toBe(true);
  });

  it("keeps the card docked above the tab bar on every kind of step", async () => {
    for (const key of ["welcome", "rosary", "done"]) {
      const rendered = await renderTour(stepIndexOf(key));
      const style = Object.assign({}, ...[screen.getByTestId("guided-tour-guide").props.style].flat(2));
      expect(style).toMatchObject({ bottom: 64 + 12 + 8, left: 20, width: 360 });
      await rendered.unmount();
    }
  });

  it("announces progress through the steps", async () => {
    await renderTour(stepIndexOf("community"));

    expect(screen.getByLabelText(`Step ${stepIndexOf("community") + 1} of ${TOUR_STEPS.length}`)).toBeTruthy();
  });

  it("speaks Spanish", async () => {
    await i18n.changeLanguage("es");

    await renderTour(stepIndexOf("community"));

    expect(screen.getByRole("header", { name: "Comunidad" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Omitir recorrido" })).toBeTruthy();
    expect(screen.getByText("Anterior")).toBeTruthy();
    expect(screen.getByText("Siguiente")).toBeTruthy();
  });

  it("keeps the desktop rail bright and rings the tab inside it", async () => {
    await renderTour(stepIndexOf("rosary"), { tabBarSpec: { ...tabBarSpec, isDesktop: true } });

    const ring = screen.getByTestId("guided-tour-tab-ring");
    const flattened = Object.assign({}, ...[ring.props.style].flat(2).filter(Boolean));
    expect(flattened.left).toBe(12 - 4);
    expect(flattened.top).toBe(20 + 56 - 4);
  });
});
