import { fireEvent, render, screen } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { HomeDashboard } from "./HomeDashboard";

const mockPush = jest.fn();
const mockGetConscienceQuestion = jest.fn();
let mockCurrentLocalDate = "2026-08-24";
let mockStreakStatus: string = "ready";
let mockProfile: { displayName: string | null; gender: "female" | "male" | null } | null = null;

jest.mock("expo-router", () => {
  const React = jest.requireActual("react") as typeof import("react");
  return {
    useFocusEffect: (effect: () => void | (() => void)) => React.useEffect(effect, [effect]),
    useRouter: () => ({ push: mockPush }),
  };
});

jest.mock("@/features/progress", () => {
  const { Text, View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    UserProgressSection: ({ onStatusChange }: { onStatusChange?: (status: string) => void }) => {
      const { useEffect } = jest.requireActual<typeof import("react")>("react");
      useEffect(() => {
        onStatusChange?.(mockStreakStatus);
      }, [onStatusChange]);
      return (
        <View testID="mock-streak-progress">
          <Text>Existing User Progress</Text>
        </View>
      );
    },
  };
});

jest.mock("@/features/prayer/rosary/hooks/useRosaryArtStylePreference", () => ({
  useRosaryArtStylePreference: () => ({ rosaryArtStyle: "comic" }),
}));

jest.mock("@/hooks/useCurrentLocalDate", () => ({
  useCurrentLocalDate: () => mockCurrentLocalDate,
}));

jest.mock("@/features/churches", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { ChurchTodayStrip: () => <Text>Church Today Strip</Text> };
});

jest.mock("./dashboard.api", () => ({
  getConscienceQuestion: (...args: unknown[]) => mockGetConscienceQuestion(...args),
  getConscienceQuestions: jest.fn().mockResolvedValue([]),
}));

jest.mock("@/features/profile", () => ({
  useCurrentProfile: () => ({ profile: mockProfile }),
}));

describe("HomeDashboard", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockStreakStatus = "ready";
    mockCurrentLocalDate = "2026-08-24";
    mockProfile = { displayName: "Mateo", gender: "male" };
    await i18n.changeLanguage("en");
    mockGetConscienceQuestion.mockResolvedValue({
      id: "conscience-1",
      question: "Did I show mercy?",
      reflection: "Choose charity today.",
    });
  });

  it("shows only the church strip, today's Rosary, streak progress, and the examination question, in that order", async () => {
    await render(<HomeDashboard />);

    expect(await screen.findByText("Did I show mercy?")).toBeTruthy();
    const sections = screen.getByLabelText("Holy Progress Dashboard").props.children;
    expect(
      sections
        .filter(Boolean)
        .map((section: { props: { testID?: string } }) => section.props.testID)
        .filter(Boolean),
    ).toEqual(["church-today-strip-container", "today-rosary-card-container", "streak-progress-container"]);
    expect(screen.getByText("Existing User Progress")).toBeTruthy();
    expect(screen.queryByText("Rosary Garden Section")).toBeNull();
    expect(screen.queryByText("Prayers by Others Section")).toBeNull();
  });

  it("opens today's scheduled digital and video Rosary", async () => {
    await render(<HomeDashboard />);

    expect(screen.getByText("Monday")).toBeTruthy();
    expect(screen.getByText("Joyful Mysteries")).toBeTruthy();

    await fireEvent.press(screen.getByLabelText("Pray digital Rosary for today's Joyful Mysteries"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/rosary",
      params: { isDecade: "false", mysteryType: "joyful", source: "today" },
    });

    await fireEvent.press(screen.getByLabelText("Pray video Rosary for today's Joyful Mysteries"));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/rosary-video", params: { mysteryType: "joyful" } });
  });

  it("hides the journey welcome while streak data exists", async () => {
    await render(<HomeDashboard />);

    expect(screen.queryByTestId("journey-welcome-container")).toBeNull();
    expect(screen.getByTestId("today-rosary-card-container")).toBeTruthy();
  });

  it("puts the journey welcome above Today's Rosary only when there is no streak data", async () => {
    mockStreakStatus = "unavailable";
    await render(<HomeDashboard />);

    const container = screen.getByLabelText("Holy Progress Dashboard");
    const journey = screen.getByTestId("journey-welcome-container");
    const today = screen.getByTestId("today-rosary-card-container");
    expect(container.children.indexOf(journey)).toBeLessThan(container.children.indexOf(today));
    expect(await screen.findByRole("header", { name: "Your journey begins, Mateo!" })).toBeTruthy();
  });
});
