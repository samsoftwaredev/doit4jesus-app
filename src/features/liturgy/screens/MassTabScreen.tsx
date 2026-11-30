import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";

import { ScreenShell } from "@/components/screen-shell";
import { ChurchHomeSection } from "@/features/churches";
import { useTourTarget } from "@/features/guide-angel/tour/TourContext";
import { localIsoDateToDate } from "@/features/prayer/rosary/data/schedule";
import { fetchScreenData } from "@/features/screen-data";
import type { ScreenDataResponse } from "@/features/screen-data";
import { useCurrentLocalDate } from "@/hooks/useCurrentLocalDate";
import { logDevelopmentError } from "@/lib/development-logger";
import { theme } from "@/theme/tokens";

import { DailyLiturgyDashboard } from "./DailyLiturgyScreen";

/** Mass tab: upcoming services at the user's churches, then the Daily Mass and today's Scripture readings. */
export function MassTabScreen() {
  const { t } = useTranslation();
  const tourTarget = useTourTarget("tour-mass");
  const currentLocalDate = useCurrentLocalDate();
  const today = useMemo(() => localIsoDateToDate(currentLocalDate), [currentLocalDate]);
  const [initialData, setInitialData] = useState<ScreenDataResponse>();
  const [isInitialLoadSettled, setIsInitialLoadSettled] = useState(false);

  useEffect(
    /** Loads the liturgy aggregate for the active local day; the liturgy card falls back to its own request. */
    function loadLiturgyAggregate() {
      let active = true;
      setInitialData(undefined);
      setIsInitialLoadSettled(false);
      void fetchScreenData({
        screen: "prayer",
        selectedMonth: today.getMonth() + 1,
        selectedYear: today.getFullYear(),
      })
        .then((data) => {
          if (active) setInitialData(data);
        })
        .catch((error) => logDevelopmentError("loading Mass tab content", error))
        .finally(() => {
          if (active) setIsInitialLoadSettled(true);
        });
      return () => {
        active = false;
      };
    },
    [today],
  );

  return (
    <ScreenShell description={t("massTab.description")} title={t("massTab.title")}>
      <View style={{ gap: theme.spacing[4], paddingBottom: theme.spacing[4] }} testID="mass-tab-cards">
        <View {...tourTarget} testID="church-home-section-container">
          <ChurchHomeSection />
        </View>
        {isInitialLoadSettled ? (
          <View testID="daily-liturgy-section-container">
            <DailyLiturgyDashboard initialData={initialData} showHighlightedVerse={false} />
          </View>
        ) : null}
      </View>
    </ScreenShell>
  );
}
