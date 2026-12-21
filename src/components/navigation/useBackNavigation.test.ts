import { renderHook } from "@testing-library/react-native";

import { useBackNavigation } from "./useBackNavigation";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, canGoBack: mockCanGoBack, replace: mockReplace }),
}));

describe("useBackNavigation", () => {
  beforeEach(() => jest.clearAllMocks());

  it("goes to the previous screen when there is history", async () => {
    mockCanGoBack.mockReturnValue(true);
    const { result } = await renderHook(() => useBackNavigation("/community"));

    result.current();

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("falls back to the parent tab when there is no history", async () => {
    mockCanGoBack.mockReturnValue(false);
    const { result } = await renderHook(() => useBackNavigation("/community"));

    result.current();

    expect(mockReplace).toHaveBeenCalledWith("/community");
    expect(mockBack).not.toHaveBeenCalled();
  });
});
