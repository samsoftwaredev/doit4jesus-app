import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useEffect, useState } from "react";

import { useAuth } from "@/features/auth";
import { getProfileAccessState, useCurrentProfile } from "@/features/profile";
import { logDevelopmentError } from "@/lib/development-logger";

const STORAGE_KEY = "@doit4jesus/pending-event-link/v1";

/** The event id in a shared link, or null for any other link. */
export function eventIdFromUrl(url: string | null): string | null {
  return url?.match(/\/events\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:[/?#]|$)/iu)?.[1] ?? null;
}

/**
 * Keeps a shared event link through sign-in.
 *
 * Signed-out visitors are redirected away from the protected event route, so the id is read from the launch link,
 * remembered, and opened once the account is ready.
 */
export function PendingEventLink() {
  const router = useRouter();
  const { isLoading, session } = useAuth();
  const access = getProfileAccessState(useCurrentProfile());
  // Read on first render, before any redirect changes the address.
  const [launchLink] = useState(() => Linking.getInitialURL());

  useEffect(() => {
    if (isLoading || session) return;
    void Promise.resolve(launchLink)
      .then((url) => {
        const id = eventIdFromUrl(url);
        return id ? AsyncStorage.setItem(STORAGE_KEY, id) : undefined;
      })
      .catch((error) => logDevelopmentError("saving a shared event link", error));
  }, [isLoading, launchLink, session]);

  useEffect(() => {
    if (!session || access !== "complete") return;
    void (async () => {
      const id = await AsyncStorage.getItem(STORAGE_KEY);
      if (!id) return;
      await AsyncStorage.removeItem(STORAGE_KEY);
      router.push(`/events/${id}` as Href);
    })().catch((error) => logDevelopmentError("opening a shared event link", error));
  }, [access, router, session]);

  return null;
}
