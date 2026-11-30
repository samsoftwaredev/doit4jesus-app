import { guideTourStorageKey, markGuideTourSeen, readGuideTourSeen } from "./guide-progress";

const mockGetItem = jest.fn();
const mockSetItem = jest.fn();

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: (...args: unknown[]) => mockGetItem(...args),
    setItem: (...args: unknown[]) => mockSetItem(...args),
  },
}));

describe("guide tour progress", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetItem.mockResolvedValue(undefined);
  });

  it("scopes the saved flag to one user", () => {
    expect(guideTourStorageKey("user-1")).toBe("@doit4jesus/guide-tour:user-1:v1");
    expect(guideTourStorageKey("user-2")).not.toBe(guideTourStorageKey("user-1"));
  });

  it("reads unseen, then seen after it is marked", async () => {
    mockGetItem.mockResolvedValueOnce(null).mockResolvedValueOnce("seen");

    await expect(readGuideTourSeen("user-1")).resolves.toBe(false);
    await markGuideTourSeen("user-1");
    expect(mockSetItem).toHaveBeenCalledWith("@doit4jesus/guide-tour:user-1:v1", "seen");
    await expect(readGuideTourSeen("user-1")).resolves.toBe(true);
  });

  it("treats unreadable storage as seen and never throws when saving fails", async () => {
    mockGetItem.mockRejectedValue(new Error("storage unavailable"));
    mockSetItem.mockRejectedValue(new Error("storage unavailable"));

    await expect(readGuideTourSeen("user-1")).resolves.toBe(true);
    await expect(markGuideTourSeen("user-1")).resolves.toBeUndefined();
  });
});
