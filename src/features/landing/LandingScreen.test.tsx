import { fireEvent, render, screen } from "@testing-library/react-native";

import LandingScreen from "@/app/index";
import { darkTheme } from "@/theme/tokens";
import type { AppTheme } from "@/theme/tokens";

let mockColorScheme: "light" | "dark" = "dark";
let mockAppTheme: AppTheme = darkTheme;
const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("@/theme/AppThemeProvider", () => ({
  useAppTheme: () => ({ colorScheme: mockColorScheme, theme: mockAppTheme }),
}));

jest.mock("@/hooks/useResponsiveLayout", () => ({
  useResponsiveLayout: () => ({
    contentWidth: 390,
    fontScale: 1,
    gutter: 16,
    height: 844,
    isDesktop: false,
    isLandscape: false,
    isLargeText: false,
    isNarrowPhone: false,
    isTablet: false,
    size: "phone",
    width: 390,
  }),
}));

describe("LandingScreen carousel", () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockColorScheme = "dark";
    mockAppTheme = darkTheme;
  });

  it("opens the login route from the sign-in action", async () => {
    await render(<LandingScreen />);

    expect(screen.getByLabelText("Do It for Jesus")).toBeTruthy();
    expect(screen.queryByLabelText("shield-cross")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));

    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("shows the requested three-view sequence and start action", async () => {
    await render(<LandingScreen />);

    expect(screen.getByRole("header", { name: "THIS ISN'T ANOTHER PRAYER APP." })).toBeTruthy();
    expect(screen.queryByText(/Most apps focus on one part of your faith life/)).toBeNull();
    expect(screen.getByRole("header", { name: "MAKE FAITH A DAILY HABIT" })).toBeTruthy();
    for (const line of ["Grow closer to Christ.", "More than prayer", "More than Scripture", "More than Rosaries"]) {
      expect(screen.getByText(line)).toBeTruthy();
    }
    expect(screen.getByText("Gamified habits that last.")).toBeTruthy();
    expect(screen.getByTestId("landing-difference-highlight")).toBeTruthy();
    expect(screen.getByText("Rosary, Scripture, liturgy")).toBeTruthy();
    expect(screen.getByText("Friends & leaderboards")).toBeTruthy();
    expect(screen.getByRole("header", { name: "GROW TOGETHER" })).toBeTruthy();
    expect(screen.getByText("Become better Catholics")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start your journey" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "SAINTHOOD." })).toBeNull();
  });
});
