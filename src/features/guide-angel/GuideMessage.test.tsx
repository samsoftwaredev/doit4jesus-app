import { render, screen } from "@testing-library/react-native";

import { GuideMessage } from "./GuideMessage";

const mockResponsive = jest.fn(() => ({ isLargeText: false }));

jest.mock("@/hooks/useResponsiveLayout", () => ({ useResponsiveLayout: () => mockResponsive() }));
jest.mock("./GuideAngel", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { GuideAngel: ({ pose, size }: { pose: string; size: number }) => <View testID={`angel-${pose}-${size}`} /> };
});

describe("GuideMessage", () => {
  beforeEach(() => {
    mockResponsive.mockReturnValue({ isLargeText: false });
  });

  it("shows Gabi beside a speech bubble with the message", async () => {
    await render(<GuideMessage message="Pick your language!" pose="point" />);

    expect(screen.getByText("Pick your language!")).toBeTruthy();
    expect(screen.getByTestId("angel-point-116")).toBeTruthy();
    expect(screen.getByTestId("guide-message").props.style).toEqual(
      expect.not.arrayContaining([expect.objectContaining({ flexDirection: "column" })]),
    );
  });

  it("stacks Gabi above the bubble for large text", async () => {
    mockResponsive.mockReturnValue({ isLargeText: true });

    await render(<GuideMessage message="Hello" />);

    expect(screen.getByTestId("guide-message").props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ flexDirection: "column" })]),
    );
    expect(screen.getByTestId("angel-wave-116")).toBeTruthy();
  });
});
