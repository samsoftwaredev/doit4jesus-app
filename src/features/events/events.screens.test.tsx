import { fireEvent, render, screen } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { CommunityEventsSection } from "./components/CommunityEventsSection";
import { EventDetailScreen } from "./screens/EventDetailScreen";

const mockPush = jest.fn();
const mockGetCommunity = jest.fn();
const mockGetEvent = jest.fn();
const mockCancel = jest.fn();
const mockSkip = jest.fn();
const mockAddToCalendar = jest.fn();

jest.mock("expo-router", () => {
  const React = jest.requireActual("react") as typeof import("react");
  return {
    useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]),
    useLocalSearchParams: () => ({ eventId: "e1" }),
    useRouter: () => ({ back: jest.fn(), canGoBack: () => true, push: mockPush, replace: jest.fn() }),
  };
});
jest.mock("./events.calendar", () => ({ addToCalendar: (entry: unknown) => mockAddToCalendar(entry) }));
jest.mock("./events.api", () => ({
  EventApiError: class extends Error {},
  getCommunityEvents: () => mockGetCommunity(),
  cancelEvent: (...args: unknown[]) => mockCancel(...args),
  getEvent: () => mockGetEvent(),
  setEventDateSkipped: (...args: unknown[]) => mockSkip(...args),
}));
jest.mock("./components/EventScreen", () => {
  const { Text, View } = jest.requireActual("react-native") as typeof import("react-native");
  return {
    EventScreen: ({ children, title }: { children: React.ReactNode; title: string }) => (
      <View>
        <Text>{title}</Text>
        {children}
      </View>
    ),
  };
});

const event = {
  eventStatus: "scheduled",
  skippedDates: [],
  hasOnlineLink: false,
  eventType: "physical",
  hasEnded: false,
  hostName: "John Paul",
  id: "e1",
  location: { city: "Austin", name: "Retreat house" },
  nextStartsAt: "2027-03-07T00:30:00.000Z",
  priceCents: 0,
  timezone: "America/Chicago",
  title: "Parish retreat",
};

describe("events screens", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await i18n.changeLanguage("en");
  });

  it("asks for a ZIP code when showing national events", async () => {
    mockGetCommunity.mockResolvedValue({ events: [event], scope: "national" });
    await render(<CommunityEventsSection />);
    expect(await screen.findByText(/Add your ZIP code/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("event-card"));
    expect(mockPush).toHaveBeenCalledWith("/events/e1");
    expect(screen.getByText("Events Near Me")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Create Event" }));
    expect(mockPush).toHaveBeenCalledWith("/events/new");
    await fireEvent.press(screen.getByText("View More"));
    expect(mockPush).toHaveBeenCalledWith("/events");
  });

  it("shows the translated section actions in Spanish", async () => {
    await i18n.changeLanguage("es");
    mockGetCommunity.mockResolvedValue({ events: [], scope: "local" });
    await render(<CommunityEventsSection />);
    expect(await screen.findByText("Eventos cerca de mí")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Crear evento" })).toBeTruthy();
    expect(screen.getByText("Ver más")).toBeTruthy();
  });

  it("does not ask again once events are local", async () => {
    mockGetCommunity.mockResolvedValue({ events: [], scope: "local" });
    await render(<CommunityEventsSection />);
    expect(await screen.findByText(/No events near you yet/)).toBeTruthy();
    expect(screen.queryByText(/Add your ZIP code/)).toBeNull();
  });

  it("shows why an administrator removed an event, without its details", async () => {
    mockGetEvent.mockResolvedValue({
      id: "e1",
      redacted: true,
      removalReason: "Venue unavailable",
      title: "Parish retreat",
      unavailableReason: "removed_by_admin",
    });
    await render(<EventDetailScreen />);
    expect(await screen.findByText("An administrator removed this event.")).toBeTruthy();
    expect(screen.getByText("Reason: Venue unavailable")).toBeTruthy();
    expect(screen.queryByText("I’m going")).toBeNull();
  });

  const detail = {
    ...event,
    audiences: ["all"],
    description: "A day of prayer.",
    faq: [],
    frequency: "weekly",
    interval: 1,
    weekdays: [],
    location: null,
    onlineUrl: null,
    attendeeCount: 1,
    capacity: null,
    unavailableReason: null,
    redacted: false,
    isHost: false,
    isAttending: false,
    upcomingDates: ["2099-03-09"],
  };

  it("holds back the online link until the reader signs up", async () => {
    mockGetEvent.mockResolvedValue({ ...detail, hasOnlineLink: true });
    await render(<EventDetailScreen />);
    expect(await screen.findByText("The online link appears after you sign up.")).toBeTruthy();
    expect(screen.queryByText("Join online")).toBeNull();
    expect(screen.queryByText("Manage event")).toBeNull();
  });

  it("lets the host skip a date and cancel with a reason", async () => {
    mockGetEvent.mockResolvedValue({ ...detail, isHost: true, status: "active" });
    mockSkip.mockResolvedValue(undefined);
    mockCancel.mockResolvedValue(undefined);
    await render(<EventDetailScreen />);

    await fireEvent.press(await screen.findByLabelText(/^Skip /));
    expect(mockSkip).toHaveBeenCalledWith("e1", "2099-03-09", true);

    await fireEvent.press(screen.getByText("Cancel event"));
    await fireEvent.changeText(screen.getByLabelText("Reason (optional, attendees see it)"), "Venue closed");
    const confirm = screen.getAllByText("Cancel event");
    await fireEvent.press(confirm[confirm.length - 1]!);
    expect(mockCancel).toHaveBeenCalledWith("e1", "Venue closed");
  });

  it("adds only the next date to the calendar", async () => {
    mockGetEvent.mockResolvedValue({ ...detail, durationMinutes: 90, title: "Parish retreat" });
    mockAddToCalendar.mockResolvedValue("added");
    await render(<EventDetailScreen />);

    await fireEvent.press(await screen.findByText("Add to calendar"));

    const [entry] = mockAddToCalendar.mock.calls[0] as [{ start: Date; end: Date }];
    expect(entry.start.toISOString()).toBe(event.nextStartsAt);
    expect(entry.end.getTime() - entry.start.getTime()).toBe(90 * 60_000);
    expect(await screen.findByText(/reminder the day before/)).toBeTruthy();
  });
});
