import AsyncStorage from "@react-native-async-storage/async-storage";

import { logDevelopmentError } from "@/lib/development-logger";

const CHURCH_STEP_PENDING = "pending";

/** Creates a device-local key scoped to one authenticated user. */
export function churchStepPendingStorageKey(userId: string): string {
  return `@doit4jesus/onboarding-church-pending:${userId}:v1`;
}

/** Reads whether this user still has to follow a church before leaving onboarding. */
export async function readChurchStepPending(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(churchStepPendingStorageKey(userId))) === CHURCH_STEP_PENDING;
  } catch (error) {
    logDevelopmentError("loading church onboarding state", error);
    return false;
  }
}

/** Marks the church step as required until the user follows a church. */
export async function markChurchStepPending(userId: string): Promise<void> {
  try {
    await AsyncStorage.setItem(churchStepPendingStorageKey(userId), CHURCH_STEP_PENDING);
  } catch (error) {
    logDevelopmentError("saving church onboarding state", error);
  }
}

/** Releases the church requirement after a church was followed. */
export async function clearChurchStepPending(userId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(churchStepPendingStorageKey(userId));
  } catch (error) {
    logDevelopmentError("clearing church onboarding state", error);
  }
}
