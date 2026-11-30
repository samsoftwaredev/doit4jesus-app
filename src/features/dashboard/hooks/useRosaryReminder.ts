import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { subscribeToRosaryCompletion } from "@/features/prayer/rosary/rosary-completion-events";
import type { ScreenDataResponse } from "@/features/screen-data";
import { logDevelopmentError } from "@/lib/development-logger";

import { getRosaryReminder, parseRosaryReminderData } from "../dashboard.api";
import type { RosaryReminderViewModel } from "../dashboard.types";

/** Loads the daily Rosary reminder and refreshes it on focus, app resume, and Rosary completion. */
export function useRosaryReminder(initialData?: ScreenDataResponse) {
  const [isLoadingReminder, setIsLoadingReminder] = useState(true);
  const [reminder, setReminder] = useState<RosaryReminderViewModel | null>(null);
  const [reminderError, setReminderError] = useState(false);

  const loadReminder = useCallback(async () => {
    setIsLoadingReminder(true);
    setReminderError(false);
    try {
      const section = initialData?.sections.rosaryReminder;
      setReminder(section ? parseRosaryReminderData(section.data) : await getRosaryReminder());
    } catch (error) {
      logDevelopmentError("loading the Rosary reminder", error);
      setReminder(null);
      setReminderError(true);
    } finally {
      setIsLoadingReminder(false);
    }
  }, [initialData]);

  useFocusEffect(
    useCallback(() => {
      void loadReminder();
    }, [loadReminder]),
  );

  useEffect(() => subscribeToRosaryCompletion(() => void loadReminder()), [loadReminder]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void loadReminder();
    });
    return () => subscription.remove();
  }, [loadReminder]);

  return { isLoadingReminder, loadReminder, reminder, reminderError };
}
