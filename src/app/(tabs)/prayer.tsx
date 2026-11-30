import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { RosaryTabScreen, firstSearchParameter } from "@/features/prayer/screens/RosaryTabScreen";
import { fetchScreenData } from "@/features/screen-data";
import type { ScreenDataResponse } from "@/features/screen-data";
import { logDevelopmentError } from "@/lib/development-logger";
import { useAppLanguage } from "@/localization";

/**
 * Rosary tab route (`/prayer`). Loads the same aggregate Home used so the Garden and reminder render without
 * extra requests; each card falls back to its own request when the aggregate is unavailable.
 */
export default function RosaryTabRoute() {
  const { scrollTo } = useLocalSearchParams<{ scrollTo?: string | string[] }>();
  const { locale } = useAppLanguage();
  const [initialData, setInitialData] = useState<ScreenDataResponse>();
  const [isSettled, setIsSettled] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchScreenData({
      country: "US",
      diocese: "dallas",
      locale: locale.toLowerCase().startsWith("es") ? "es-MX" : "en-US",
      screen: "home",
    })
      .then((data) => {
        if (active) setInitialData(data);
      })
      .catch((error) => logDevelopmentError("loading Rosary tab aggregate data", error))
      .finally(() => {
        if (active) setIsSettled(true);
      });
    return () => {
      active = false;
    };
  }, [locale]);

  return isSettled ? <RosaryTabScreen initialData={initialData} scrollTarget={firstSearchParameter(scrollTo)} /> : null;
}
