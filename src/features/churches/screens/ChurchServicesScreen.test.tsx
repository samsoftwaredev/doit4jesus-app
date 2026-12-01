import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SectionList } from "react-native";

import { i18n } from "@/localization";

import { ChurchServicesScreen } from "./ChurchServicesScreen";

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockGetUpcoming = jest.fn();

jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack, push: mockPush }) }));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual<typeof import("react-native-safe-area-context")>("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock("../churches.api", () => ({
  getUpcomingChurchServices: (...args: unknown[]) => mockGetUpcoming(...args),
}));

const now = new Date(2026, 10, 25, 12, 0, 0);
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const at = (day: number, hour: number) => new Date(2026, 10, day, hour, 0, 0).toISOString();
const item = (id: string, startsAt: string, serviceType = "mass") => ({
  churchId: "church-1",
  churchName: "St. Mary Cathedral",
  endsAt: null,
  id,
  serviceType,
  startsAt,
  timezone: zone,
});
const page = (data: unknown[], hasMore = false, nextOffset: number | null = null) => ({
  data,
  meta: { hasMore, limit: 100, nextOffset, offset: 0 },
});

describe("ChurchServicesScreen", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await i18n.changeLanguage("en");
  });

  it("lists services by day from yesterday on, dimming ones that ended", async () => {
    mockGetUpcoming.mockResolvedValue(
      page([
        item("y", at(24, 9), "confession"),
        item("t1", at(25, 8)),
        item("t2", at(25, 18)),
        item("n", at(26, 9), "adoration"),
      ]),
    );
    await render(<ChurchServicesScreen now={now} />);

    expect(await screen.findByText("Yesterday")).toBeTruthy();
    expect(screen.getByText("Today")).toBeTruthy();
    expect(screen.getByText("Tomorrow")).toBeTruthy();
    expect(screen.getAllByText("St. Mary Cathedral").length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText("Ended").length).toBeGreaterThanOrEqual(2);
    expect(mockGetUpcoming).toHaveBeenCalledWith(
      expect.objectContaining({ days: 16, from: new Date(2026, 10, 24).toISOString(), limit: 100, offset: 0 }),
    );
  });

  it("says Adoration instead of Eucharistic Adoration", async () => {
    mockGetUpcoming.mockResolvedValue(page([item("a", at(26, 9), "adoration")]));
    await render(<ChurchServicesScreen now={now} />);
    expect(await screen.findByRole("tab", { name: "Adoration" })).toBeTruthy();
    expect(screen.getAllByText("Adoration").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("Eucharistic Adoration")).toBeNull();
  });

  it("follows pagination so a busy week is complete", async () => {
    mockGetUpcoming
      .mockResolvedValueOnce(page([item("a", at(25, 8))], true, 100))
      .mockResolvedValueOnce(page([item("b", at(25, 18))]));
    await render(<ChurchServicesScreen now={now} />);
    await screen.findByText("Today");
    await waitFor(() => expect(mockGetUpcoming).toHaveBeenCalledTimes(2));
    expect(mockGetUpcoming).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 100 }));
  });

  it("filters by service type", async () => {
    mockGetUpcoming.mockResolvedValue(page([item("m", at(25, 8)), item("c", at(25, 15), "confession")]));
    await render(<ChurchServicesScreen now={now} />);
    await screen.findByText("Today");
    await fireEvent.press(screen.getByRole("tab", { name: "Confession" }));
    expect(screen.queryByLabelText(/^Mass,/)).toBeNull();
    expect(screen.getByLabelText(/^Confession,/)).toBeTruthy();
  });

  it("shows an empty state that links to church discovery", async () => {
    mockGetUpcoming.mockResolvedValue(page([]));
    await render(<ChurchServicesScreen now={now} />);
    await fireEvent.press(await screen.findByRole("button", { name: "Find a church" }));
    expect(mockPush).toHaveBeenCalledWith("/churches");
  });

  it("shows an error with retry", async () => {
    mockGetUpcoming.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(page([item("a", at(25, 8))]));
    await render(<ChurchServicesScreen now={now} />);
    expect(await screen.findByText("We couldn’t load the church services.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try Again" }));
    expect(await screen.findByText("Today")).toBeTruthy();
  });

  describe("opening on Today", () => {
    const mockScrollTo = jest.fn();
    const layout = (height: number) => ({ nativeEvent: { layout: { height, width: 390, x: 0, y: 0 } } });

    beforeEach(() => {
      mockScrollTo.mockReset();
      jest
        .spyOn(SectionList.prototype, "getScrollResponder")
        .mockReturnValue({ scrollTo: mockScrollTo } as unknown as ReturnType<SectionList["getScrollResponder"]>);
    });

    afterEach(() => {
      jest.restoreAllMocks();
      jest.useRealTimers();
    });

    async function renderList(services: unknown[] = [item("y", at(24, 9), "confession"), item("t", at(25, 8))]) {
      mockGetUpcoming.mockResolvedValue(page(services));
      await render(<ChurchServicesScreen now={now} />);
      await screen.findByText("Today");
    }

    const yesterdayHeader = () => screen.getByText("Yesterday");
    const yesterdayRow = () => screen.getByLabelText(/^Confession,/);

    it("scrolls straight to Today once everything above it has been measured, and only once", async () => {
      await renderList();
      expect(mockScrollTo).not.toHaveBeenCalled();

      await fireEvent(yesterdayHeader(), "layout", layout(40));
      expect(mockScrollTo).not.toHaveBeenCalled();

      await fireEvent(yesterdayRow(), "layout", layout(72));
      expect(mockScrollTo).toHaveBeenCalledTimes(1);
      expect(mockScrollTo).toHaveBeenCalledWith({ animated: false, y: 112 });

      // Later re-measurements (for example after text resizes) never move the list again.
      await fireEvent(yesterdayRow(), "layout", layout(90));
      expect(mockScrollTo).toHaveBeenCalledTimes(1);
    });

    it("counts the empty-day footer when yesterday has no services", async () => {
      await renderList([item("t", at(25, 8))]);

      await fireEvent(yesterdayHeader(), "layout", layout(40));
      expect(mockScrollTo).not.toHaveBeenCalled();

      await fireEvent(screen.getAllByText("No services")[0], "layout", layout(36));
      expect(mockScrollTo).toHaveBeenCalledWith({ animated: false, y: 76 });
    });

    it("adds up every row of a busy yesterday", async () => {
      const busyYesterday = Array.from({ length: 12 }, (_, index) =>
        item(`y${index}`, at(24, 6 + index), "confession"),
      );
      await renderList([...busyYesterday, item("t", at(25, 8))]);

      await fireEvent(yesterdayHeader(), "layout", layout(40));
      for (const row of screen.getAllByLabelText(/^Confession,/)) {
        expect(mockScrollTo).not.toHaveBeenCalled();
        await fireEvent(row, "layout", layout(70));
      }

      expect(mockScrollTo).toHaveBeenCalledTimes(1);
      expect(mockScrollTo).toHaveBeenCalledWith({ animated: false, y: 40 + 12 * 70 });
    });

    it("falls back to an estimate if some rows never report a size", async () => {
      jest.useFakeTimers();
      await renderList([
        item("y1", at(24, 9), "confession"),
        item("y2", at(24, 11), "confession"),
        item("t", at(25, 8)),
      ]);
      await fireEvent(yesterdayHeader(), "layout", layout(40));
      await fireEvent(screen.getAllByLabelText(/^Confession,/)[0], "layout", layout(80));
      expect(mockScrollTo).not.toHaveBeenCalled();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(2000);
      });

      // Measured 40 + 80, plus the missing row estimated at the 60 average.
      expect(mockScrollTo).toHaveBeenCalledWith({ animated: false, y: 180 });
    });

    it("never fights a user who has started scrolling", async () => {
      await renderList();
      await fireEvent(screen.getByTestId("church-services-list"), "scrollBeginDrag");

      await fireEvent(yesterdayHeader(), "layout", layout(40));
      await fireEvent(yesterdayRow(), "layout", layout(72));

      expect(mockScrollTo).not.toHaveBeenCalled();
    });

    it("does not jump back to Today when the filter changes", async () => {
      await renderList();
      await fireEvent(yesterdayHeader(), "layout", layout(40));
      await fireEvent(yesterdayRow(), "layout", layout(72));
      expect(mockScrollTo).toHaveBeenCalledTimes(1);

      await fireEvent.press(screen.getByRole("tab", { name: "Confession" }));
      await fireEvent(yesterdayHeader(), "layout", layout(40));

      expect(mockScrollTo).toHaveBeenCalledTimes(1);
    });

    it("renders enough rows up front that everything above Today is measured, however busy yesterday was", async () => {
      const busyYesterday = Array.from({ length: 30 }, (_, index) => item(`y${index}`, at(24, 6 + (index % 12))));
      await renderList([...busyYesterday, item("t", at(25, 8))]);

      expect(screen.getByTestId("church-services-list").props.initialNumToRender).toBe(30 + 2 + 1 + 10);
    });
  });
});
