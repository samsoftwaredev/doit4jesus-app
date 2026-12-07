import * as Location from "expo-location";

export type DeviceLocationResult =
  { latitude: number; longitude: number; status: "ok" } | { status: "denied" | "unavailable" };

/**
 * Asks for foreground location once and reads one position. Works on iOS, Android and in browsers
 * (which need HTTPS or localhost). The position is only used to find nearby churches; it is never stored.
 * Callers round it with `approximateCoordinates` before showing or sending it.
 */
export async function getDeviceLocation(): Promise<DeviceLocationResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { status: "denied" };
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: position.coords.latitude, longitude: position.coords.longitude, status: "ok" };
  } catch {
    return { status: "unavailable" };
  }
}
