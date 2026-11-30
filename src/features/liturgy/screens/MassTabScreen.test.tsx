import { render, screen, waitFor } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { MassTabScreen } from "./MassTabScreen";

const mockFetchScreenData = jest.fn();

jest.mock("@/components/screen-shell", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ScreenShell: ({ children, title }: { children: React.ReactNode; title: string }) => (
      <View accessibilityLabel={title}>{children}</View>
    ),
  };
});

jest.mock("@/features/screen-data", () => ({
  fetchScreenData: (...args: unknown[]) => mockFetchScreenData(...args),
}));

jest.mock("@/hooks/useCurrentLocalDate", () => ({ useCurrentLocalDate: () => "2026-08-24" }));

jest.mock("@/features/churches", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { ChurchHomeSection: () => <Text>Church Home Section</Text> };
});

jest.mock("./DailyLiturgyScreen", () => {
  const { Text, View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    DailyLiturgyDashboard: ({ showHighlightedVerse = true }: { showHighlightedVerse?: boolean }) => (
      <View>
        <Text>Daily Mass</Text>
        <Text>Today’s Scripture Readings</Text>
        {showHighlightedVerse ? <Text>Daily Scripture Quote</Text> : null}
      </View>
    ),
  };
});

describe("MassTabScreen", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await i18n.changeLanguage("en");
    mockFetchScreenData.mockResolvedValue({ errors: {}, screen: "prayer", sections: {} });
  });

  it("shows upcoming church services, then the Daily Mass and today's Scripture readings", async () => {
    await render(<MassTabScreen />);

    expect(await screen.findByText("Daily Mass")).toBeTruthy();
    expect(screen.getByText("Today’s Scripture Readings")).toBeTruthy();
    expect(screen.queryByText("Daily Scripture Quote")).toBeNull();
    const cards = screen.getByTestId("mass-tab-cards").props.children;
    expect(cards.filter(Boolean).map((card: { props: { testID?: string } }) => card.props.testID)).toEqual([
      "church-home-section-container",
      "daily-liturgy-section-container",
    ]);
    expect(mockFetchScreenData).toHaveBeenCalledWith({ screen: "prayer", selectedMonth: 8, selectedYear: 2026 });
  });

  it("still renders the liturgy card when the aggregate request fails", async () => {
    mockFetchScreenData.mockRejectedValue(new Error("offline"));

    await render(<MassTabScreen />);

    await waitFor(() => expect(screen.getByText("Daily Mass")).toBeTruthy());
    expect(screen.getByText("Church Home Section")).toBeTruthy();
  });
});
