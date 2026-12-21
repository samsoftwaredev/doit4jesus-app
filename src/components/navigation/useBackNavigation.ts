import { useRouter } from "expo-router";
import { useCallback } from "react";

export type BackFallback = "/" | "/home" | "/prayer" | "/mass" | "/community" | "/profile";

/**
 * Returns a back handler that returns to the previous screen when there is history and otherwise
 * (cold start, deep link, web refresh) goes to the screen's parent tab so the user is never stranded.
 */
export function useBackNavigation(fallback: BackFallback): () => void {
  const router = useRouter();

  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  }, [fallback, router]);
}
