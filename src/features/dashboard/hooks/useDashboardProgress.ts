import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { subscribeToRosaryCompletion } from "@/features/prayer/rosary/rosary-completion-events";
import {
  fetchDashboardProgress,
  fetchLevels,
  fetchRecentRosaryActivities,
  fetchRosaryStats,
  isProgressNotFoundError,
  parseDashboardProgressData,
  parseLevelsData,
  parseRecentRosaryActivitiesData,
  parseRosaryStatsData,
  type LevelCatalogEntry,
  type RecentRosaryActivity,
} from "@/features/progress";
import type { ScreenDataResponse } from "@/features/screen-data";
import { logDevelopmentError } from "@/lib/development-logger";

type DashboardProgress = Awaited<ReturnType<typeof fetchDashboardProgress>>;
type RosaryStats = Awaited<ReturnType<typeof fetchRosaryStats>>;

/**
 * Loads the Holy Progress and Level Progress cards' data and keeps it fresh on focus, app resume, and Rosary completion.
 * A 404 from the progress endpoint means there is nothing to show, so the cards are hidden instead of failing.
 */
export function useDashboardProgress(initialData?: ScreenDataResponse) {
  const [isLoadingHolyDetails, setIsLoadingHolyDetails] = useState(true);
  const [isLoadingProgress, setIsLoadingProgress] = useState(true);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [levelCatalog, setLevelCatalog] = useState<LevelCatalogEntry[] | null>(null);
  const [progress, setProgress] = useState<DashboardProgress | null>(null);
  const [progressError, setProgressError] = useState(false);
  const [progressNotFound, setProgressNotFound] = useState(false);
  const [recentRosaryActivities, setRecentRosaryActivities] = useState<RecentRosaryActivity[] | null>(null);
  const [rosaryStats, setRosaryStats] = useState<RosaryStats | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [holyDetailsError, setHolyDetailsError] = useState(false);
  const [isActivityPointsVisible, setIsActivityPointsVisible] = useState(false);

  const loadProgress = useCallback(async () => {
    setIsLoadingProgress(true);
    setProgressError(false);
    setProgressNotFound(false);
    try {
      const section = initialData?.sections.progress;
      setProgress(section ? parseDashboardProgressData(section.data) : await fetchDashboardProgress());
    } catch (error) {
      logDevelopmentError("loading dashboard progress", error);
      setProgress(null);
      if (isProgressNotFoundError(error)) setProgressNotFound(true);
      else setProgressError(true);
    } finally {
      setIsLoadingProgress(false);
    }
  }, [initialData]);

  const loadStats = useCallback(async () => {
    setIsLoadingStats(true);
    setStatsError(false);
    try {
      const section = initialData?.sections.rosaryStats;
      setRosaryStats(section ? parseRosaryStatsData(section.data) : await fetchRosaryStats());
    } catch (error) {
      logDevelopmentError("loading Rosary statistics", error);
      setRosaryStats(null);
      setStatsError(true);
    } finally {
      setIsLoadingStats(false);
    }
  }, [initialData]);

  const loadHolyDetails = useCallback(async () => {
    setIsLoadingHolyDetails(true);
    setHolyDetailsError(false);

    const levelsSection = initialData?.sections.levels;
    const activitiesSection = initialData?.sections.rosaryActivities;
    const [levels, activities] = await Promise.allSettled([
      levelsSection ? Promise.resolve(parseLevelsData(levelsSection.data)) : fetchLevels(),
      activitiesSection
        ? Promise.resolve(parseRecentRosaryActivitiesData(activitiesSection.data))
        : fetchRecentRosaryActivities(),
    ]);

    setLevelCatalog(levels.status === "fulfilled" ? levels.value : null);
    setRecentRosaryActivities(activities.status === "fulfilled" ? activities.value : null);
    // A failed activity request must not be presented as an empty Rosary history.
    setHolyDetailsError(activities.status === "rejected");
    setIsLoadingHolyDetails(false);
  }, [initialData]);

  const refreshAll = useCallback(() => {
    void loadProgress();
    void loadStats();
    void loadHolyDetails();
  }, [loadHolyDetails, loadProgress, loadStats]);

  useFocusEffect(
    useCallback(() => {
      refreshAll();
    }, [refreshAll]),
  );

  useEffect(() => subscribeToRosaryCompletion(refreshAll), [refreshAll]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refreshAll();
    });
    return () => subscription.remove();
  }, [refreshAll]);

  const openActivityPoints = useCallback(() => setIsActivityPointsVisible(true), []);
  const closeActivityPoints = useCallback(() => setIsActivityPointsVisible(false), []);

  return {
    closeActivityPoints,
    holyDetailsError,
    isActivityPointsVisible,
    isLoadingHolyDetails,
    isLoadingProgress,
    isLoadingStats,
    levelCatalog,
    openActivityPoints,
    progress,
    progressError,
    progressNotFound,
    recentRosaryActivities,
    rosaryStats,
    statsError,
  };
}
