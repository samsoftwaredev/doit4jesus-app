import { fireEvent, render, screen } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { ChurchTodayStrip } from "./ChurchTodayStrip";

const mockPush = jest.fn();
const mockGetUpcoming = jest.fn();
const mockGetChurchEvents = jest.fn();

jest.mock("expo-router", () => ({
  useFocusEffect: (effect: () => void | (() => void)) => {
    const React = jest.requireActual("react") as typeof import("react");
    React.useEffect(effect, [effect]);
  },
  useRouter: () => ({ push: mockPush }),
}));
jest.mock("@/features/events/events.api", () => ({
  getFollowedChurchEvents: (...args: unknown[]) => mockGetChurchEvents(...args),
}));
jest.mock("../../churches.api", () => ({
  getUpcomingChurchServices: (...args: unknown[]) => mockGetUpcoming(...args),
}));

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const now = new Date(2026, 10, 25, 8, 0, 0);
const at = (day: number, hour: number) => new Date(2026, 10, day, hour, 0, 0).toISOString();
const item = (id: string, startsAt: string, serviceType = "mass", churchName = "St. Mary") => ({
  churchId: id,
  churchName,
  endsAt: null,
  id,
  serviceType,
  startsAt,
  timezone: zone,
});
const response = (data: unknown[], hasMore = false) => ({
  data,
  meta: { hasMore, limit: 100, nextOffset: null, offset: 0 },
});

describe("ChurchTodayStrip", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockGetChurchEvents.mockResolvedValue([]);
    await i18n.changeLanguage("en");
  });

  it("renders nothing when there are no Mass or Adoration times", async () => {
    mockGetUpcoming.mockResolvedValue(response([item("c", at(25, 9), "confession")]));
    await render(<ChurchTodayStrip now={now} />);
    await screen.findByTestId("church-today-strip", {}, { timeout: 200 }).catch(() => undefined);
    expect(screen.queryByTestId("church-today-strip")).toBeNull();
    expect(mockGetUpcoming).toHaveBeenCalledWith(expect.objectContaining({ days: 14 }));
  });

  it("shows the next time first, with same-time services side by side", async () => {
    mockGetUpcoming.mockResolvedValue(
      response([
        item("a", at(25, 9), "mass", "St. Mary"),
        item("b", at(25, 9), "adoration", "St. Joseph"),
        item("c", at(26, 8), "mass", "St. Mary"),
        item("past", at(25, 6), "mass", "Old"),
      ]),
    );
    await render(<ChurchTodayStrip now={now} />);
    const cards = await screen.findAllByTestId("church-today-strip-card");
    expect(cards).toHaveLength(2);
    expect(screen.getByText("Today")).toBeTruthy();
    expect(screen.getByText("Tomorrow")).toBeTruthy();
    expect(screen.getByText("St. Joseph")).toBeTruthy();
    expect(screen.getAllByText("Adoration")).toHaveLength(1);
    expect(screen.queryByText("Old")).toBeNull();
    expect(screen.queryByText("Confession")).toBeNull();
  });

  it("ends with a Load more card that opens the services page", async () => {
    const many = Array.from({ length: 8 }, (_, index) => item(`s${index}`, at(26, 8 + index)));
    mockGetUpcoming.mockResolvedValue(response(many));
    await render(<ChurchTodayStrip now={now} />);
    expect(await screen.findAllByTestId("church-today-strip-card")).toHaveLength(7);
    await fireEvent.press(screen.getByRole("link", { name: "Load more" }));
    expect(mockPush).toHaveBeenCalledWith("/churches/services");
  });

  it("shows followed-church events in time order, even without service times", async () => {
    mockGetUpcoming.mockRejectedValue(new Error("offline"));
    mockGetChurchEvents.mockResolvedValue([
      {
        church: { id: "c1", name: "St. Mary" },
        hasEnded: false,
        id: "e1",
        nextStartsAt: at(26, 18),
        timezone: zone,
        title: "Parish retreat",
      },
    ]);
    await render(<ChurchTodayStrip now={now} />);
    expect(await screen.findByText("Parish retreat")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("church-today-strip-event"));
    expect(mockPush).toHaveBeenCalledWith("/events/e1");
    expect(mockGetChurchEvents).toHaveBeenCalledWith(14);
  });
});
