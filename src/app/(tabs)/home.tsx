import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { ScreenShell } from "@/components/screen-shell";
import { HeaderActionGroup } from "@/components/ui";
import { HomeDashboard } from "@/features/dashboard";
import { useNotificationBadge } from "@/features/notifications";
import { fetchScreenData } from "@/features/screen-data";
import type { ScreenDataResponse } from "@/features/screen-data";
import { logDevelopmentError } from "@/lib/development-logger";
import { useAppLanguage } from "@/localization";

/** Renders Home: church times, today's Rosary with streaks, and the daily examination question. */
export default function HomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { locale } = useAppLanguage();
  const { count: notificationCount, refresh: refreshNotificationCount } = useNotificationBadge();
  const [initialData, setInitialData] = useState<ScreenDataResponse>();
  const [isInitialLoadSettled, setIsInitialLoadSettled] = useState(false);

  /** Loads Home's initial card data in one authenticated aggregate request. */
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
      .catch((error) => {
        logDevelopmentError("loading Home aggregate data", error);
        // Individual card loaders remain the fallback when aggregate data is unavailable.
      })
      .finally(() => {
        if (active) setIsInitialLoadSettled(true);
      });
    return () => {
      active = false;
    };
  }, [locale]);

  useFocusEffect(
    useCallback(() => {
      void refreshNotificationCount();
    }, [refreshNotificationCount]),
  );

  return (
    <ScreenShell
      actions={
        <HeaderActionGroup
          notificationUnreadCount={notificationCount}
          onMessagesPress={() => router.push("/messages")}
          onNotificationsPress={() => router.push("/notifications")}
          onSettingsPress={() => router.push("/settings")}
        />
      }
      description={t("home.description")}
      showLogo
    >
      {isInitialLoadSettled ? <HomeDashboard initialData={initialData} /> : null}
    </ScreenShell>
  );
}
