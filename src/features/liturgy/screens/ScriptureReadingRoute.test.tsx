import { render, screen } from "@testing-library/react-native";

import ScriptureReadingRoute from "@/app/liturgy/[readingId]";

let mockParams: { readingId?: string | string[] } = {};

jest.mock("expo-router", () => ({ useLocalSearchParams: () => mockParams }));
jest.mock("@/features/liturgy/screens", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { ScriptureReadingScreen: ({ readingId }: { readingId: string }) => <Text>reading:{readingId}</Text> };
});

describe("Scripture reading route", () => {
  it("opens the reading named in the URL", async () => {
    mockParams = { readingId: "gospel" };

    await render(<ScriptureReadingRoute />);

    expect(screen.getByText("reading:gospel")).toBeTruthy();
  });

  it("uses the first value when the parameter is repeated", async () => {
    mockParams = { readingId: ["psalm", "gospel"] };

    await render(<ScriptureReadingRoute />);

    expect(screen.getByText("reading:psalm")).toBeTruthy();
  });
});
