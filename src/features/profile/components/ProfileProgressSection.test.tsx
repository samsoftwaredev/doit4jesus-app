import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { notifyRosaryCompletionRecorded } from "@/features/prayer/rosary/rosary-completion-events";
import { i18n } from "@/localization";

import { ProfileProgressSection } from "./ProfileProgressSection";

const mockFetchDashboardProgress = jest.fn();
const mockFetchLevels = jest.fn();
const mockFetchRecentRosaryActivities = jest.fn();
const mockFetchRosaryStats = jest.fn();

jest.mock("expo-router", () => {
  const React = jest.requireActual("react") as typeof import("react");
  return { useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]) };
});

jest.mock("@/features/progress", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    EarnedBadgesSection: () => <Text>Earned Badges Section</Text>,
    fetchDashboardProgress: (...args: unknown[]) => mockFetchDashboardProgress(...args),
    fetchLevels: (...args: unknown[]) => mockFetchLevels(...args),
    fetchRecentRosaryActivities: (...args: unknown[]) => mockFetchRecentRosaryActivities(...args),
    fetchRosaryStats: (...args: unknown[]) => mockFetchRosaryStats(...args),
    isProgressNotFoundError: (error: unknown) => (error as { status?: number } | undefined)?.status === 404,
  };
});

describe("ProfileProgressSection", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await i18n.changeLanguage("en");
    mockFetchDashboardProgress.mockResolvedValue({
      currentLevel: { code: "devoted", levelNumber: 3, minimumTotalXp: 3000, name: "Devoted" },
      levelProgressPercentage: 44,
      lifetimePoints: 4320,
      nextLevel: { code: "faithful", levelNumber: 4, minimumTotalXp: 6000, name: "Faithful" },
      totalXp: 4320,
      weeklyPoints: 210,
      xpIntoCurrentLevel: 1320,
      xpRequiredForNextLevel: 3000,
      yearlyPoints: 4320,
    });
    mockFetchLevels.mockResolvedValue([{ code: "faithful", levelNumber: 4, minimumTotalXp: 6000, name: "Faithful" }]);
    mockFetchRecentRosaryActivities.mockResolvedValue([
      {
        completedAt: "2026-08-29T15:25:00.000Z",
        id: "activity-1",
        occurredAt: "2026-08-29T15:00:00.000Z",
        quantity: 1,
      },
    ]);
    mockFetchRosaryStats.mockResolvedValue({ rosariesPrayed: 86 });
  });

  it("puts Badges first, then Level Progress with Holy Progress second in a carousel", async () => {
    await render(<ProfileProgressSection gender="male" />);
    await screen.findByRole("header", { name: "Level Progress" });

    const section = screen.getByTestId("profile-progress-section");
    const badges = screen.getByText("Earned Badges Section");
    const carousel = screen.getByTestId("progress-cards-carousel-container");
    expect(section.children.indexOf(badges)).toBeLessThan(section.children.indexOf(carousel));

    const levelPage = screen.getByTestId("level-progress-card-container");
    const holyPage = screen.getByTestId("holy-progress-card-container", { includeHiddenElements: true });
    expect(levelPage.parent?.children.indexOf(levelPage)).toBe(0);
    expect(levelPage.parent?.children.indexOf(holyPage)).toBe(1);

    await fireEvent.press(screen.getByLabelText("Show Holy Progress"));
    expect(screen.getByLabelText("Rosaries, 86")).toBeTruthy();
  });

  it("refetches authoritative progress data after a Rosary is completed", async () => {
    await render(<ProfileProgressSection gender="male" />);
    await screen.findByRole("header", { name: "Level Progress" });

    await act(async () => {
      notifyRosaryCompletionRecorded();
    });

    await waitFor(() => {
      expect(mockFetchDashboardProgress).toHaveBeenCalledTimes(2);
      expect(mockFetchLevels).toHaveBeenCalledTimes(2);
      expect(mockFetchRecentRosaryActivities).toHaveBeenCalledTimes(2);
      expect(mockFetchRosaryStats).toHaveBeenCalledTimes(2);
    });
  });

  it("hides the Level and Holy Progress cards (but keeps Badges) when the progress request returns 404", async () => {
    mockFetchDashboardProgress.mockRejectedValue(Object.assign(new Error("Not found"), { status: 404 }));

    await render(<ProfileProgressSection gender="male" />);

    await waitFor(() => expect(mockFetchDashboardProgress).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId("progress-cards-carousel-container")).toBeNull());
    expect(screen.getByText("Earned Badges Section")).toBeTruthy();
  });

  it("keeps the Level and Holy Progress cards for other progress failures", async () => {
    mockFetchDashboardProgress.mockRejectedValue(Object.assign(new Error("Server error"), { status: 500 }));

    await render(<ProfileProgressSection gender="male" />);

    await waitFor(() => expect(mockFetchDashboardProgress).toHaveBeenCalled());
    expect(screen.getByTestId("progress-cards-carousel-container")).toBeTruthy();
  });
});
