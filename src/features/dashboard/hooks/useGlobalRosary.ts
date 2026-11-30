import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { getGlobalRosaryStats } from "@/features/prayer/data/globalRosaryStats.api";
import type { GlobalRosaryStats } from "@/features/prayer/data/globalRosaryStats.api";
import { logDevelopmentError } from "@/lib/development-logger";

import { getLifetimeGlobalLeaderboard, getWeeklyGlobalLeaderboard } from "../dashboard.api";
import type { GlobalRosaryLeaderboard } from "../dashboard.types";

/** Loads global Rosary totals once and ignores any older request that resolves late. */
export function useGlobalRosaryStats() {
  const [globalStats, setGlobalStats] = useState<GlobalRosaryStats | null>(null);
  const [globalStatsError, setGlobalStatsError] = useState(false);
  const [isGlobalStatsLoading, setIsGlobalStatsLoading] = useState(true);
  const requestIdRef = useRef(0);

  const loadGlobalStats = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsGlobalStatsLoading(true);
    setGlobalStatsError(false);
    setGlobalStats(null);
    try {
      const nextStats = await getGlobalRosaryStats();
      if (requestId === requestIdRef.current) setGlobalStats(nextStats);
    } catch (error) {
      logDevelopmentError("loading global Rosary statistics", error);
      if (requestId === requestIdRef.current) setGlobalStatsError(true);
    } finally {
      if (requestId === requestIdRef.current) setIsGlobalStatsLoading(false);
    }
  }, []);

  useEffect(
    /** Starts the one-time request and invalidates it when the screen unmounts. */
    function loadInitialGlobalStats() {
      void loadGlobalStats();
      return () => {
        requestIdRef.current += 1;
      };
    },
    [loadGlobalStats],
  );

  return { globalStats, globalStatsError, isGlobalStatsLoading, loadGlobalStats };
}

/** Loads the weekly and lifetime global leaderboards on focus and ignores stale responses. */
export function useGlobalLeaderboards() {
  const [isLifetimeLoading, setIsLifetimeLoading] = useState(true);
  const [isWeeklyLoading, setIsWeeklyLoading] = useState(true);
  const [lifetimeLeaderboard, setLifetimeLeaderboard] = useState<GlobalRosaryLeaderboard | null>(null);
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState<GlobalRosaryLeaderboard | null>(null);
  const [lifetimeError, setLifetimeError] = useState(false);
  const [weeklyError, setWeeklyError] = useState(false);
  const lifetimeRequestIdRef = useRef(0);
  const weeklyRequestIdRef = useRef(0);

  const loadWeekly = useCallback(async () => {
    const requestId = ++weeklyRequestIdRef.current;
    setIsWeeklyLoading(true);
    setWeeklyError(false);
    try {
      const next = await getWeeklyGlobalLeaderboard();
      if (requestId !== weeklyRequestIdRef.current) return;
      setWeeklyLeaderboard(next);
    } catch (error) {
      logDevelopmentError("loading the weekly global leaderboard", error);
      if (requestId !== weeklyRequestIdRef.current) return;
      setWeeklyLeaderboard(null);
      setWeeklyError(true);
    } finally {
      if (requestId === weeklyRequestIdRef.current) setIsWeeklyLoading(false);
    }
  }, []);

  const loadLifetime = useCallback(async () => {
    const requestId = ++lifetimeRequestIdRef.current;
    setIsLifetimeLoading(true);
    setLifetimeError(false);
    try {
      const next = await getLifetimeGlobalLeaderboard();
      if (requestId !== lifetimeRequestIdRef.current) return;
      setLifetimeLeaderboard(next);
    } catch (error) {
      logDevelopmentError("loading the lifetime global leaderboard", error);
      if (requestId !== lifetimeRequestIdRef.current) return;
      setLifetimeLeaderboard(null);
      setLifetimeError(true);
    } finally {
      if (requestId === lifetimeRequestIdRef.current) setIsLifetimeLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadLifetime();
      void loadWeekly();

      /** Invalidates pending requests when the screen is no longer focused. */
      return function invalidateRequests() {
        lifetimeRequestIdRef.current += 1;
        weeklyRequestIdRef.current += 1;
      };
    }, [loadLifetime, loadWeekly]),
  );

  return {
    isLifetimeLoading,
    isWeeklyLoading,
    lifetimeError,
    lifetimeLeaderboard,
    loadLifetime,
    loadWeekly,
    weeklyError,
    weeklyLeaderboard,
  };
}
