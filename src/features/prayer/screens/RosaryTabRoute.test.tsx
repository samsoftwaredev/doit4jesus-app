import { render, screen } from "@testing-library/react-native";

import RosaryTabRoute from "@/app/(tabs)/prayer";

const mockFetchScreenData = jest.fn();
let mockScrollTo: string | string[] | undefined;

jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({ scrollTo: mockScrollTo }) }));
jest.mock("@/features/screen-data", () => ({
  fetchScreenData: (...args: unknown[]) => mockFetchScreenData(...args),
}));
jest.mock("@/localization", () => ({ useAppLanguage: () => ({ locale: "en-US" }) }));
jest.mock("@/features/prayer/screens/RosaryTabScreen", () => ({
  firstSearchParameter: (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value),
  RosaryTabScreen: (props: { scrollTarget?: string }) => {
    const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
    return <Text>{props.scrollTarget ?? "no-target"}</Text>;
  },
}));

describe("Rosary tab route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockScrollTo = undefined;
    mockFetchScreenData.mockResolvedValue({ errors: {}, screen: "home", sections: {} });
  });

  it("renders the Rosary tab (no longer a redirect to Home) once the aggregate request settles", async () => {
    await render(<RosaryTabRoute />);

    expect(await screen.findByText("no-target")).toBeTruthy();
    expect(mockFetchScreenData).toHaveBeenCalledWith({
      country: "US",
      diocese: "dallas",
      locale: "en-US",
      screen: "home",
    });
  });

  it("passes the Garden scroll target through, even when it arrives as a repeated parameter", async () => {
    mockScrollTo = ["garden", "ignored"];

    await render(<RosaryTabRoute />);

    expect(await screen.findByText("garden")).toBeTruthy();
  });

  it("still renders the tab when the aggregate request fails", async () => {
    mockFetchScreenData.mockRejectedValue(new Error("offline"));

    await render(<RosaryTabRoute />);

    expect(await screen.findByText("no-target")).toBeTruthy();
  });
});
