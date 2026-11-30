import AsyncStorage from "@react-native-async-storage/async-storage";

import { logDevelopmentError } from "@/lib/development-logger";

const GUIDE_TOUR_SEEN = "seen";

/** Creates a device-local key scoped to one authenticated user. */
export function guideTourStorageKey(userId: string): string {
  return `@doit4jesus/guide-tour:${userId}:v1`;
}

/** Reads whether this user already finished or skipped the first-time Home tour on this device. */
export async function readGuideTourSeen(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(guideTourStorageKey(userId))) === GUIDE_TOUR_SEEN;
  } catch (error) {
    logDevelopmentError("loading the guide tour state", error);
    // Treat an unreadable flag as seen so a storage problem never traps the user behind a tour.
    return true;
  }
}

/** Records that the tour was finished or skipped. Storage failure never blocks the user. */
export async function markGuideTourSeen(userId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(guideTourStorageKey(userId), GUIDE_TOUR_SEEN);
  } catch (error) {
    logDevelopmentError("saving the guide tour state", error);
  }
}
