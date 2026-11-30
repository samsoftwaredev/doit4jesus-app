import { fireEvent, render, screen } from "@testing-library/react-native";

import { FriendsScreen } from "./FriendsScreen";
import { johnRequest, leaderboard, maria, mockFriendsDashboard } from "./friends.test-utils";

const mockPush = jest.fn();
const mockGetLifetimeGlobalLeaderboard = jest.fn();
const mockGetWeeklyGlobalLeaderboard = jest.fn();
const mockFetchApprovedPrayerIntentions = jest.fn();
const firstIntention = { id: "intention-1", title: "Praying for Recovery" };
const secondIntention = { id: "intention-2", title: "Praying for Peace" };

jest.mock("expo-router", () => {
  const React = jest.requireActual("react") as typeof import("react");
  return {
    useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]),
    useRouter: () => ({ back: jest.fn(), push: mockPush, replace: jest.fn() }),
  };
});
jest.mock("@/features/dashboard/dashboard.api", () => ({
  getLifetimeGlobalLeaderboard: (...args: unknown[]) => mockGetLifetimeGlobalLeaderboard(...args),
  getWeeklyGlobalLeaderboard: (...args: unknown[]) => mockGetWeeklyGlobalLeaderboard(...args),
}));
jest.mock("@/features/dashboard/components", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    LeaderboardCard: ({
      lifetimeError,
      onRetryLifetime,
      onRetryWeekly,
      weeklyError,
    }: {
      lifetimeError: boolean;
      onRetryLifetime: () => void;
      onRetryWeekly: () => void;
      weeklyError: boolean;
    }) => (
      <>
        <Text>Global Leaderboards</Text>
        {weeklyError ? (
          <Pressable accessibilityLabel="Retry weekly global leaderboard" onPress={onRetryWeekly}>
            <Text>Weekly global leaderboard unavailable</Text>
          </Pressable>
        ) : null}
        {lifetimeError ? (
          <Pressable accessibilityLabel="Retry lifetime global leaderboard" onPress={onRetryLifetime}>
            <Text>Lifetime global leaderboard unavailable</Text>
          </Pressable>
        ) : null}
      </>
    ),
  };
});
jest.mock("@/features/prayer/intentions", () => ({
  cacheApprovedPrayerIntentions: jest.fn(),
  fetchApprovedPrayerIntentions: (...args: unknown[]) => mockFetchApprovedPrayerIntentions(...args),
}));
jest.mock("@/features/prayer/components", () => {
  const { Pressable, Text, View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    PrayersByOthers: ({
      errorMessage,
      hasMore,
      intentions,
      onCreateIntention,
      onLoadMore,
      onOpenIntention,
      onOpenMyIntentions,
      onRetry,
      onSeeAll,
    }: {
      errorMessage?: string;
      hasMore: boolean;
      intentions: { id: string; title: string }[];
      onCreateIntention: () => void;
      onLoadMore: () => void;
      onOpenIntention: (id: string) => void;
      onOpenMyIntentions: () => void;
      onRetry: () => void;
      onSeeAll: () => void;
    }) => (
      <View>
        <Text>Prayers by Others Section</Text>
        {intentions.map((intention) => (
          <Pressable
            accessibilityLabel={`Open ${intention.title}`}
            key={intention.id}
            onPress={() => onOpenIntention(intention.id)}
          >
            <Text>{intention.title}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityLabel="Share an intention" onPress={onCreateIntention} />
        <Pressable accessibilityLabel="Open my intentions" onPress={onOpenMyIntentions} />
        <Pressable accessibilityLabel="See all intentions" onPress={onSeeAll} />
        {hasMore ? <Pressable accessibilityLabel="Load more intentions" onPress={onLoadMore} /> : null}
        {errorMessage ? <Pressable accessibilityLabel="Retry intentions" onPress={onRetry} /> : null}
      </View>
    ),
  };
});
jest.mock("@/features/friends/friends.hooks", () => ({
  useFriendProfile: jest.fn(),
  useFriendRequests: jest.fn(),
  useFriendSearch: jest.fn(),
  useFriends: jest.fn(),
  useFriendsComparison: jest.fn(),
  useRosaryLeaderboard: jest.fn(),
  useSendFriendRequest: jest.fn(),
}));

const hooks = jest.requireMock("@/features/friends/friends.hooks") as Record<string, jest.Mock>;

describe("FriendsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFriendsDashboard(hooks);
    mockGetLifetimeGlobalLeaderboard.mockResolvedValue({ currentUserEntry: null, entries: [] });
    mockGetWeeklyGlobalLeaderboard.mockResolvedValue({ currentUserEntry: null, entries: [] });
    mockFetchApprovedPrayerIntentions.mockResolvedValue({
      data: [],
      meta: { hasMore: false, limit: 10, nextOffset: null, offset: 0 },
    });
  });

  it("renders friends, points, rank, and requests", async () => {
    await render(<FriendsScreen />);

    expect(screen.getByText("Community")).toBeTruthy();
    expect(screen.getByText("Compete with one another in prayer.")).toBeTruthy();
    expect(screen.getByText("Leaderboard")).toBeTruthy();
    expect(screen.getByText("240")).toBeTruthy();
    expect(screen.getByText("Virgin Mary (You)")).toBeTruthy();
    expect(screen.getByText("John Paul")).toBeTruthy();
    expect(screen.getByText("Your friends")).toBeTruthy();
    expect(screen.queryByText("Global Leaderboards")).toBeNull();
    expect(mockGetWeeklyGlobalLeaderboard).not.toHaveBeenCalled();
    expect(mockGetLifetimeGlobalLeaderboard).not.toHaveBeenCalled();
    expect(screen.queryByTestId("community-section-global-leaderboard")).toBeNull();
  });

  it("renders the loading state", async () => {
    mockFriendsDashboard(hooks, { friends: [], isLoading: true });
    hooks.useRosaryLeaderboard.mockReturnValue({ isLoading: true });
    hooks.useFriendRequests.mockReturnValue({ isLoading: true });
    await render(<FriendsScreen />);
    expect(screen.getAllByText(/Loading/i).length).toBeGreaterThan(0);
  });

  it("renders the empty friends state", async () => {
    mockFriendsDashboard(hooks, { friends: [] });
    await render(<FriendsScreen />);
    expect(screen.getByText("Your fellowship begins here")).toBeTruthy();
  });

  it("opens friend search from the leaderboard CTA", async () => {
    await render(<FriendsScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Add Friends" }));
    expect(mockPush).toHaveBeenCalledWith("/friends/add");
  });

  it("renders a leaderboard error without hiding the screen", async () => {
    mockFriendsDashboard(hooks);
    hooks.useRosaryLeaderboard.mockReturnValue({ error: "Network unavailable", isLoading: false });
    await render(<FriendsScreen />);
    expect(screen.getByText("Couldn't load the leaderboard")).toBeTruthy();
  });

  it("accepts and declines incoming friend requests", async () => {
    const friendsReload = jest.fn(() => Promise.resolve());
    const leaderboardReload = jest.fn(() => Promise.resolve());
    const resolve = jest.fn(() => Promise.resolve());
    hooks.useFriends.mockReturnValue({
      error: undefined,
      friends: [maria],
      hasMore: false,
      isLoading: false,
      isLoadingMore: false,
      loadMore: jest.fn(),
      reload: friendsReload,
    });
    hooks.useRosaryLeaderboard.mockReturnValue({
      error: undefined,
      isLoading: false,
      isLoadingMore: false,
      leaderboard,
      loadMore: jest.fn(),
      periodType: "weekly",
      reload: leaderboardReload,
      setPeriodType: jest.fn(),
    });
    hooks.useFriendRequests.mockReturnValue({
      error: undefined,
      isLoading: false,
      isMutatingId: undefined,
      reload: jest.fn(),
      requests: [johnRequest],
      resolve,
    });
    await render(<FriendsScreen />);

    await fireEvent.press(screen.getByLabelText("Accept friend request from John Paul"));
    expect(resolve).toHaveBeenCalledWith(johnRequest, "accepted");
    expect(friendsReload).toHaveBeenCalledTimes(1);
    expect(leaderboardReload).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByLabelText("Decline friend request from John Paul"));
    expect(resolve).toHaveBeenCalledWith(johnRequest, "rejected");
  });

  it("shows Prayers by Others as the last card of Community", async () => {
    await render(<FriendsScreen />);

    const container = await screen.findByTestId("prayers-by-others-section-container");
    expect(screen.getByText("Prayers by Others Section")).toBeTruthy();
    const scrollContent = container.parent?.children ?? [];
    expect(scrollContent.indexOf(container)).toBe(scrollContent.length - 1);
  });

  it("paginates public intentions and keeps all intention actions", async () => {
    mockFetchApprovedPrayerIntentions
      .mockResolvedValueOnce({
        data: [firstIntention],
        meta: { hasMore: true, limit: 10, nextOffset: 10, offset: 0 },
      })
      .mockResolvedValueOnce({
        data: [secondIntention],
        meta: { hasMore: false, limit: 10, nextOffset: null, offset: 10 },
      });

    await render(<FriendsScreen />);
    expect(await screen.findByText(firstIntention.title)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Load more intentions"));
    expect(await screen.findByText(secondIntention.title)).toBeTruthy();
    expect(mockFetchApprovedPrayerIntentions).toHaveBeenNthCalledWith(2, { limit: 10, offset: 10 });

    await fireEvent.press(screen.getByLabelText(`Open ${firstIntention.title}`));
    await fireEvent.press(screen.getByLabelText("Share an intention"));
    await fireEvent.press(screen.getByLabelText("Open my intentions"));
    await fireEvent.press(screen.getByLabelText("See all intentions"));

    expect(mockPush).toHaveBeenCalledWith({ pathname: "/intention-rosary", params: { intentionId: "intention-1" } });
    expect(mockPush).toHaveBeenCalledWith("/create-prayer-intention");
    expect(mockPush).toHaveBeenCalledWith("/my-prayer-intentions");
    expect(mockPush).toHaveBeenCalledWith("/prayer-intentions");
  });

  it("retries public intentions after an error", async () => {
    mockFetchApprovedPrayerIntentions.mockRejectedValueOnce(new Error("Network unavailable")).mockResolvedValueOnce({
      data: [firstIntention],
      meta: { hasMore: false, limit: 10, nextOffset: null, offset: 0 },
    });

    await render(<FriendsScreen />);

    await fireEvent.press(await screen.findByLabelText("Retry intentions"));
    expect(await screen.findByText(firstIntention.title)).toBeTruthy();
  });
});
