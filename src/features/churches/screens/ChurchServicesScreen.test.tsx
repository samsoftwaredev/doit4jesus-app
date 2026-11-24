import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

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
});
