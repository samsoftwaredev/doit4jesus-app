import { getDeviceLocation } from "./useDeviceLocation";

const mockRequest = jest.fn();
const mockPosition = jest.fn();
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  getCurrentPositionAsync: (...args: unknown[]) => mockPosition(...args),
  requestForegroundPermissionsAsync: (...args: unknown[]) => mockRequest(...args),
}));

describe("getDeviceLocation", () => {
  beforeEach(() => jest.clearAllMocks());

  it("returns the current coordinates after permission is granted", async () => {
    mockRequest.mockResolvedValue({ granted: true });
    mockPosition.mockResolvedValue({ coords: { latitude: 30.27, longitude: -97.74 } });
    await expect(getDeviceLocation()).resolves.toEqual({ latitude: 30.27, longitude: -97.74, status: "ok" });
  });

  it("reports denied permission without reading the position", async () => {
    mockRequest.mockResolvedValue({ granted: false });
    await expect(getDeviceLocation()).resolves.toEqual({ status: "denied" });
    expect(mockPosition).not.toHaveBeenCalled();
  });

  it("reports unavailable when the position cannot be read", async () => {
    mockRequest.mockResolvedValue({ granted: true });
    mockPosition.mockRejectedValue(new Error("no gps"));
    await expect(getDeviceLocation()).resolves.toEqual({ status: "unavailable" });
  });
});
