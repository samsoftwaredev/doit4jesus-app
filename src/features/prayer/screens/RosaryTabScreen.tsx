import type { ComponentRef } from "react";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { LayoutChangeEvent, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";

import { ScreenShell } from "@/components/screen-shell";
import { DailyRosaryCard, JourneyWelcomeCard, LeaderboardCard } from "@/features/dashboard/components";
import { useGlobalLeaderboards, useGlobalRosaryStats, useRosaryReminder } from "@/features/dashboard/hooks";
import { AllMysteries, GlobalRosaryStatsCard, RosaryGuideCards } from "@/features/prayer/components";
import { useTourTarget } from "@/features/guide-angel/tour/TourContext";
import { RosaryGardenSection } from "@/features/prayer/rosary/garden/components";
import type { RosaryMysteryType } from "@/features/prayer/rosary/types/rosary";
import { useCurrentProfile } from "@/features/profile";
import type { ScreenDataResponse } from "@/features/screen-data";
import { theme } from "@/theme/tokens";

/** Quiet period after the last Garden position change before a one-time Garden route target is cleared. */
const GARDEN_SCROLL_SETTLE_MS = 800;
const MYSTERY_COLUMN_GAP = theme.spacing[2];

/** Extracts a single search-parameter value when Expo Router supplies a repeated parameter array. */
export function firstSearchParameter(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export type RosaryTabScreenProps = {
  /** Home aggregate sections (garden, reminder); each card falls back to its own request when absent. */
  initialData?: ScreenDataResponse;
  /** Value of the `scrollTo` route parameter. `garden` scrolls to the Rosary Garden once. */
  scrollTarget?: string;
};

/** Rosary tab: mysteries, Rosary guide, daily flower reminder, Garden, global leaderboard, and global totals. */
export function RosaryTabScreen({ initialData, scrollTarget }: RosaryTabScreenProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const hasScrolledToGardenRef = useRef(false);
  const [gardenLayoutY, setGardenLayoutY] = useState<number | null>(null);
  const [contentOffsetY, setContentOffsetY] = useState(0);
  const { profile } = useCurrentProfile();
  const reminder = useRosaryReminder(initialData);
  const tourTarget = useTourTarget("tour-rosary");
  const leaderboards = useGlobalLeaderboards();
  const globalStats = useGlobalRosaryStats();

  /** Records where the card list starts below the page header inside the scroll content. */
  const handleContentLayout = useCallback((event: LayoutChangeEvent) => {
    setContentOffsetY(event.nativeEvent.layout.y);
  }, []);

  /** Records the Garden position within the card list, which is relative to the list rather than the scroll view. */
  const handleGardenLayout = useCallback((event: LayoutChangeEvent) => {
    setGardenLayoutY(event.nativeEvent.layout.y);
  }, []);

  const gardenOffsetY = gardenLayoutY === null ? null : contentOffsetY + gardenLayoutY;

  useEffect(
    /**
     * Scrolls an incoming Garden route to the measured Rosary Garden.
     *
     * Cards above the Garden finish loading after the first layout and push it down, so the scroll is repeated
     * whenever its position changes and the one-time target is only cleared once the position has stopped moving.
     */
    function scrollToRequestedGarden() {
      if (scrollTarget !== "garden") {
        hasScrolledToGardenRef.current = false;
        return;
      }
      if (gardenOffsetY === null || !scrollViewRef.current) return;

      scrollViewRef.current.scrollTo({ animated: !hasScrolledToGardenRef.current, y: gardenOffsetY });
      hasScrolledToGardenRef.current = true;
      const settleTimer = setTimeout(() => router.setParams({ scrollTo: undefined }), GARDEN_SCROLL_SETTLE_MS);
      return () => clearTimeout(settleTimer);
    },
    [gardenOffsetY, router, scrollTarget],
  );

  /** Starts a manually selected full mystery set. */
  const openMystery = useCallback(
    (mysteryType: RosaryMysteryType) => {
      router.push({ pathname: "/rosary", params: { isDecade: "false", mysteryType, source: "manual" } });
    },
    [router],
  );

  /** Scrolls to the Garden from the daily Rosary card. */
  const viewGarden = useCallback(() => {
    if (gardenOffsetY !== null) scrollViewRef.current?.scrollTo({ animated: true, y: gardenOffsetY });
  }, [gardenOffsetY]);

  /** Starts a Rosary from the embedded Garden while retaining its established prayer source. */
  const prayTodayFromGarden = useCallback(() => {
    router.push({ pathname: "/rosary", params: { source: "today" } });
  }, [router]);

  /** Opens another user's profile, where a friend request can be sent. */
  const openUserProfile = useCallback(
    (username: string) => router.push({ pathname: "/friends/user/[username]", params: { username } }),
    [router],
  );

  return (
    <ScreenShell description={t("rosaryTab.description")} scrollViewRef={scrollViewRef} title={t("rosaryTab.title")}>
      <View onLayout={handleContentLayout} style={styles.cards} testID="rosary-tab-cards">
        <View {...tourTarget} testID="all-mysteries-section-container">
          <AllMysteries gap={MYSTERY_COLUMN_GAP} onOpenMystery={openMystery} />
        </View>
        <View testID="rosary-guide-section-container">
          <RosaryGuideCards />
        </View>
        <View testID="daily-rosary-card-container">
          {!reminder.isLoadingReminder && reminder.reminderError ? (
            <JourneyWelcomeCard displayName={profile?.displayName ?? null} gender={profile?.gender ?? null} />
          ) : (
            <DailyRosaryCard
              error={reminder.reminderError}
              isLoading={reminder.isLoadingReminder}
              onExpired={() => void reminder.loadReminder()}
              onPrayRosary={() => router.push({ pathname: "/rosary", params: { source: "rosary-tab" } })}
              onRetry={() => void reminder.loadReminder()}
              onViewGarden={viewGarden}
              reminder={reminder.reminder}
            />
          )}
        </View>
        <View onLayout={handleGardenLayout} testID="rosary-garden-section-container">
          <RosaryGardenSection initialData={initialData} onPrayToday={prayTodayFromGarden} />
        </View>
        <View testID="global-leaderboard-card-container">
          <LeaderboardCard
            isLifetimeLoading={leaderboards.isLifetimeLoading}
            isWeeklyLoading={leaderboards.isWeeklyLoading}
            lifetimeError={leaderboards.lifetimeError}
            lifetimeLeaderboard={leaderboards.lifetimeLeaderboard}
            onOpenProfile={openUserProfile}
            onRetryLifetime={leaderboards.loadLifetime}
            onRetryWeekly={leaderboards.loadWeekly}
            weeklyError={leaderboards.weeklyError}
            weeklyLeaderboard={leaderboards.weeklyLeaderboard}
          />
        </View>
        <View testID="global-rosary-stats-section-container">
          <GlobalRosaryStatsCard
            error={globalStats.globalStatsError}
            isLoading={globalStats.isGlobalStatsLoading}
            onRetry={globalStats.loadGlobalStats}
            stats={globalStats.globalStats}
          />
        </View>
      </View>
    </ScreenShell>
  );
}

const styles = { cards: { gap: theme.spacing[4], paddingBottom: theme.spacing[4] } } as const;
