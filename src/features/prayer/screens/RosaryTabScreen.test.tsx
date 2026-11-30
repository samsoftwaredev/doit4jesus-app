import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { notifyRosaryCompletionRecorded } from "@/features/prayer/rosary/rosary-completion-events";
import { i18n } from "@/localization";

import { RosaryTabScreen } from "./RosaryTabScreen";

const mockPush = jest.fn();
const mockSetParams = jest.fn();
const mockScrollTo = jest.fn();
const mockGetRosaryReminder = jest.fn();
const mockGetLifetimeGlobalLeaderboard = jest.fn();
const mockGetWeeklyGlobalLeaderboard = jest.fn();
const mockGetGlobalRosaryStats = jest.fn();
const mockLeaderboardCardProps = jest.fn();
const mockFocusCleanups: (() => void)[] = [];
let mockProfile: { displayName: string | null; gender: "female" | "male" | null } | null = null;

jest.mock("expo-router", () => {
  const React = jest.requireActual("react") as typeof import("react");
  return {
    useFocusEffect: (effect: () => void | (() => void)) =>
      React.useEffect(() => {
        const cleanup = effect();
        if (cleanup) mockFocusCleanups.push(cleanup);
        return cleanup;
      }, [effect]),
    useRouter: () => ({ navigate: jest.fn(), push: mockPush, setParams: mockSetParams }),
  };
});

jest.mock("@/components/screen-shell", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ScreenShell: ({
      children,
      scrollViewRef,
      title,
    }: {
      children: React.ReactNode;
      scrollViewRef: { current: unknown };
      title: string;
    }) => {
      scrollViewRef.current = { scrollTo: mockScrollTo };
      return <View accessibilityLabel={title}>{children}</View>;
    },
  };
});

jest.mock("@/features/progress", () => ({}));

jest.mock("@/features/prayer/components", () => {
  const { Pressable, Text, View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    AllMysteries: ({ onOpenMystery }: { onOpenMystery: (mysteryType: string) => void }) => (
      <Pressable accessibilityLabel="Open Joyful Mysteries" onPress={() => onOpenMystery("joyful")}>
        <Text>All Mysteries Section</Text>
      </Pressable>
    ),
    GlobalRosaryStatsCard: ({
      error,
      isLoading,
      onRetry,
      stats,
    }: {
      error: boolean;
      isLoading: boolean;
      onRetry: () => void;
      stats: { totalRosariesPrayed: number } | null;
    }) => (
      <View>
        {isLoading ? <Text>Global stats loading</Text> : null}
        {stats ? <Text>Global total {stats.totalRosariesPrayed}</Text> : null}
        {error ? (
          <Pressable accessibilityLabel="Retry global Rosary statistics" onPress={onRetry}>
            <Text>Global stats unavailable</Text>
          </Pressable>
        ) : null}
      </View>
    ),
    RosaryGuideCards: () => (
      <View>
        <Text>History of the Rosary</Text>
        <Text>What It Promises</Text>
      </View>
    ),
  };
});

jest.mock("@/features/prayer/data/globalRosaryStats.api", () => ({
  getGlobalRosaryStats: (...args: unknown[]) => mockGetGlobalRosaryStats(...args),
}));

jest.mock("@/features/prayer/rosary/garden/components", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { RosaryGardenSection: () => <Text>Rosary Garden Section</Text> };
});

jest.mock("@/features/dashboard/components", () => {
  const actual = jest.requireActual("@/features/dashboard/components") as Record<string, unknown>;
  const { Pressable, Text, View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ...actual,
    LeaderboardCard: (props: {
      isLifetimeLoading: boolean;
      isWeeklyLoading: boolean;
      lifetimeError: boolean;
      onRetryLifetime: () => void;
      onRetryWeekly: () => void;
      weeklyError: boolean;
    }) => {
      mockLeaderboardCardProps(props);
      return (
        <View>
          <Text>Global Leaderboards</Text>
          {props.weeklyError ? (
            <Pressable accessibilityLabel="Retry weekly global leaderboard" onPress={props.onRetryWeekly} />
          ) : null}
          {props.lifetimeError ? (
            <Pressable accessibilityLabel="Retry lifetime global leaderboard" onPress={props.onRetryLifetime} />
          ) : null}
        </View>
      );
    },
  };
});

jest.mock("@/features/dashboard/dashboard.api", () => ({
  getLifetimeGlobalLeaderboard: (...args: unknown[]) => mockGetLifetimeGlobalLeaderboard(...args),
  getRosaryReminder: (...args: unknown[]) => mockGetRosaryReminder(...args),
  getWeeklyGlobalLeaderboard: (...args: unknown[]) => mockGetWeeklyGlobalLeaderboard(...args),
}));

jest.mock("@/features/profile", () => ({
  useCurrentProfile: () => ({ profile: mockProfile }),
}));

function layout(testID: string, y: number) {
  return fireEvent(screen.getByTestId(testID), "layout", {
    nativeEvent: { layout: { height: 100, width: 390, x: 0, y } },
  });
}

describe("RosaryTabScreen", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockFocusCleanups.length = 0;
    await i18n.changeLanguage("en");
    mockProfile = { displayName: "Mateo", gender: "male" };
    mockGetRosaryReminder.mockResolvedValue({
      completed: false,
      deadlineAt: "2026-08-30T05:00:00.000Z",
      serverNow: "2026-08-29T18:00:00.000Z",
      streak: { current: 28, longest: 42, status: "active" },
    });
    mockGetWeeklyGlobalLeaderboard.mockResolvedValue({ currentUserEntry: null, entries: [] });
    mockGetLifetimeGlobalLeaderboard.mockResolvedValue({ currentUserEntry: null, entries: [] });
    mockGetGlobalRosaryStats.mockResolvedValue({ currentUserContribution: null, totalRosariesPrayed: 26 });
  });

  it("shows the requested cards in order and only those cards", async () => {
    await render(<RosaryTabScreen />);
    await screen.findByText("Global total 26");

    const cards = screen.getByTestId("rosary-tab-cards").props.children;
    expect(cards.map((card: { props: { testID?: string } }) => card.props.testID)).toEqual([
      "all-mysteries-section-container",
      "rosary-guide-section-container",
      "daily-rosary-card-container",
      "rosary-garden-section-container",
      "global-leaderboard-card-container",
      "global-rosary-stats-section-container",
    ]);
    expect(screen.getByText("History of the Rosary")).toBeTruthy();
    expect(screen.getByText("What It Promises")).toBeTruthy();
    expect(screen.getByText("Plant Today’s Flower")).toBeTruthy();
    expect(screen.getByText("Global Leaderboards")).toBeTruthy();
  });

  it("starts a manually selected mystery and the existing Rosary route", async () => {
    await render(<RosaryTabScreen />);
    await screen.findByLabelText("Pray Rosary");

    await fireEvent.press(screen.getByLabelText("Open Joyful Mysteries"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/rosary",
      params: { isDecade: "false", mysteryType: "joyful", source: "manual" },
    });

    await fireEvent.press(screen.getByLabelText("Pray Rosary"));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/rosary", params: { source: "rosary-tab" } });
  });

  it("refetches the reminder after a Rosary is completed without reloading the leaderboards", async () => {
    await render(<RosaryTabScreen />);
    await waitFor(() => expect(mockGetRosaryReminder).toHaveBeenCalledTimes(1));

    await act(async () => {
      notifyRosaryCompletionRecorded();
    });

    await waitFor(() => expect(mockGetRosaryReminder).toHaveBeenCalledTimes(2));
    expect(mockGetWeeklyGlobalLeaderboard).toHaveBeenCalledTimes(1);
    expect(mockGetLifetimeGlobalLeaderboard).toHaveBeenCalledTimes(1);
  });

  it("replaces an unavailable reminder with the journey welcome", async () => {
    mockGetRosaryReminder.mockRejectedValue(new Error("404"));

    await render(<RosaryTabScreen />);

    expect(await screen.findByRole("header", { name: "Your journey begins, Mateo!" })).toBeTruthy();
    expect(screen.queryByLabelText("Retry Rosary reminder")).toBeNull();
  });

  it("retries global Rosary statistics independently after an error", async () => {
    mockGetGlobalRosaryStats
      .mockRejectedValueOnce(new Error("Network unavailable"))
      .mockResolvedValueOnce({ currentUserContribution: null, totalRosariesPrayed: 28 });

    await render(<RosaryTabScreen />);

    await fireEvent.press(await screen.findByLabelText("Retry global Rosary statistics"));
    expect(await screen.findByText("Global total 28")).toBeTruthy();
    expect(mockGetGlobalRosaryStats).toHaveBeenCalledTimes(2);
  });

  it("retries weekly and lifetime global leaderboards independently", async () => {
    mockGetWeeklyGlobalLeaderboard
      .mockRejectedValueOnce(new Error("Weekly unavailable"))
      .mockResolvedValueOnce({ currentUserEntry: null, entries: [] });
    mockGetLifetimeGlobalLeaderboard
      .mockRejectedValueOnce(new Error("Lifetime unavailable"))
      .mockResolvedValueOnce({ currentUserEntry: null, entries: [] });

    await render(<RosaryTabScreen />);

    await fireEvent.press(await screen.findByLabelText("Retry weekly global leaderboard"));
    await fireEvent.press(await screen.findByLabelText("Retry lifetime global leaderboard"));

    expect(mockGetWeeklyGlobalLeaderboard).toHaveBeenCalledTimes(2);
    expect(mockGetLifetimeGlobalLeaderboard).toHaveBeenCalledTimes(2);
  });

  it("ignores a pending global leaderboard response after the tab loses focus", async () => {
    const staleWeeklyLeaderboard = { currentUserEntry: null, entries: [], period: { code: "stale-week" } };
    let resolveWeeklyLeaderboard: (value: typeof staleWeeklyLeaderboard) => void = () => undefined;
    mockGetWeeklyGlobalLeaderboard.mockReturnValue(
      new Promise<typeof staleWeeklyLeaderboard>((resolve) => {
        resolveWeeklyLeaderboard = resolve;
      }),
    );

    const rendered = await render(<RosaryTabScreen />);

    await waitFor(() => expect(mockGetWeeklyGlobalLeaderboard).toHaveBeenCalledTimes(1));
    const cleanup = mockFocusCleanups.find((registeredCleanup) => registeredCleanup.name === "invalidateRequests");
    expect(cleanup).toBeDefined();

    await act(async () => {
      cleanup?.();
      resolveWeeklyLeaderboard(staleWeeklyLeaderboard);
      await Promise.resolve();
    });

    expect(
      mockLeaderboardCardProps.mock.calls.some(
        ([props]: [{ weeklyLeaderboard?: unknown }]) => props.weeklyLeaderboard === staleWeeklyLeaderboard,
      ),
    ).toBe(false);
    await rendered.unmount();
  });

  describe("Garden route target", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    async function renderWithTarget(scrollTarget?: string) {
      await render(<RosaryTabScreen scrollTarget={scrollTarget} />);
      await act(async () => {
        await Promise.resolve();
      });
    }

    it("scrolls to the Garden measured from the top of the tab, including the header above the cards", async () => {
      await renderWithTarget("garden");
      await layout("rosary-tab-cards", 180);
      await layout("rosary-garden-section-container", 1400);

      expect(mockScrollTo).toHaveBeenLastCalledWith({ animated: true, y: 1580 });
    });

    it("follows the Garden when cards above it finish loading, then clears the target once it settles", async () => {
      await renderWithTarget("garden");
      await layout("rosary-tab-cards", 180);
      await layout("rosary-garden-section-container", 1400);
      await layout("rosary-garden-section-container", 1900);

      expect(mockScrollTo).toHaveBeenLastCalledWith({ animated: false, y: 2080 });
      expect(mockSetParams).not.toHaveBeenCalled();

      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(mockSetParams).toHaveBeenCalledTimes(1);
      expect(mockSetParams).toHaveBeenCalledWith({ scrollTo: undefined });
    });

    it("does not scroll when the tab is opened without a Garden target", async () => {
      await renderWithTarget(undefined);
      await layout("rosary-tab-cards", 180);
      await layout("rosary-garden-section-container", 1400);

      expect(mockScrollTo).not.toHaveBeenCalled();
    });
  });
});
