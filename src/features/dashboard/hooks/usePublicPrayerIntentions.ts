import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { cacheApprovedPrayerIntentions, fetchApprovedPrayerIntentions } from "@/features/prayer/intentions";
import type { ApprovedPrayerIntention } from "@/features/prayer/intentions";
import { logDevelopmentError } from "@/lib/development-logger";

const PREVIEW_LIMIT = 10;

/** Appends a new intentions page while preserving order and removing overlapping identifiers. */
function appendUniqueIntentions(current: ApprovedPrayerIntention[], incoming: ApprovedPrayerIntention[]) {
  const currentIds = new Set(current.map((intention) => intention.id));
  return [...current, ...incoming.filter((intention) => !currentIds.has(intention.id))];
}

/** Loads the public prayer-intentions carousel (first page + load more) and the navigation handlers around it. */
export function usePublicPrayerIntentions() {
  const { t } = useTranslation();
  const router = useRouter();
  const [intentions, setIntentions] = useState<ApprovedPrayerIntention[]>([]);
  const [intentionsError, setIntentionsError] = useState<string>();
  const [isLoadingIntentions, setIsLoadingIntentions] = useState(true);
  const [isLoadingMoreIntentions, setIsLoadingMoreIntentions] = useState(false);
  const [hasMoreIntentions, setHasMoreIntentions] = useState(false);
  const [nextIntentionsOffset, setNextIntentionsOffset] = useState<number | null>(null);
  const isLoadingMoreRef = useRef(false);

  const loadIntentions = useCallback(async () => {
    setIntentionsError(undefined);
    setIsLoadingIntentions(true);
    setHasMoreIntentions(false);
    setNextIntentionsOffset(null);
    try {
      const page = await fetchApprovedPrayerIntentions({ limit: PREVIEW_LIMIT });
      cacheApprovedPrayerIntentions(page.data);
      setIntentions(page.data);
      setHasMoreIntentions(page.meta.hasMore);
      setNextIntentionsOffset(page.meta.nextOffset);
    } catch (error) {
      logDevelopmentError("loading approved prayer intentions", error);
      setIntentionsError(error instanceof Error ? error.message : t("prayerHome.intentionsLoadError"));
    } finally {
      setIsLoadingIntentions(false);
    }
  }, [t]);

  useEffect(() => {
    void loadIntentions();
  }, [loadIntentions]);

  /** Appends the next public-intentions page without duplicating overlapping records. */
  const loadMoreIntentions = useCallback(async () => {
    if (!hasMoreIntentions || nextIntentionsOffset === null || isLoadingMoreRef.current) return;

    isLoadingMoreRef.current = true;
    setIsLoadingMoreIntentions(true);
    setIntentionsError(undefined);
    try {
      const page = await fetchApprovedPrayerIntentions({ limit: PREVIEW_LIMIT, offset: nextIntentionsOffset });
      cacheApprovedPrayerIntentions(page.data);
      setIntentions((current) => appendUniqueIntentions(current, page.data));
      setHasMoreIntentions(page.meta.hasMore);
      setNextIntentionsOffset(page.meta.nextOffset);
    } catch (error) {
      logDevelopmentError("loading more approved prayer intentions", error);
      setIntentionsError(error instanceof Error ? error.message : t("prayerHome.intentionsMoreError"));
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMoreIntentions(false);
    }
  }, [hasMoreIntentions, nextIntentionsOffset, t]);

  const seeAllIntentions = useCallback(() => router.push("/prayer-intentions"), [router]);
  const openIntention = useCallback(
    (intentionId: string) => router.push({ pathname: "/intention-rosary", params: { intentionId } }),
    [router],
  );
  const createIntention = useCallback(() => router.push("/create-prayer-intention"), [router]);
  const openMyIntentions = useCallback(() => router.push("/my-prayer-intentions"), [router]);

  return {
    createIntention,
    hasMoreIntentions,
    intentions,
    intentionsError,
    isLoadingIntentions,
    isLoadingMoreIntentions,
    loadIntentions,
    loadMoreIntentions,
    openIntention,
    openMyIntentions,
    seeAllIntentions,
  };
}
