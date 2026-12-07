import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";

import { ChurchTodayStrip } from "@/features/churches";
import { MomentForPrayer } from "@/features/prayer/components/MomentForPrayer";
import { getRosaryContent } from "@/features/prayer/rosary/data/localizedRosaryContent";
import { getRosaryMysterySetFromContent } from "@/features/prayer/rosary/data/rosaryMysteries";
import { getTodayRosaryMysteryType, getWeekdayLabel, localIsoDateToDate } from "@/features/prayer/rosary/data/schedule";
import { useRosaryArtStylePreference } from "@/features/prayer/rosary/hooks/useRosaryArtStylePreference";
import { useTourTarget } from "@/features/guide-angel/tour/TourContext";
import { useCurrentProfile } from "@/features/profile";
import { UserProgressSection, type UserProgressStatus } from "@/features/progress";
import type { ScreenDataResponse } from "@/features/screen-data";
import { useCurrentLocalDate } from "@/hooks/useCurrentLocalDate";
import { useAppLanguage } from "@/localization";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { ConscienceQuestionCard, JourneyWelcomeCard } from "./components";
import { useConscienceQuestion } from "./hooks";

/**
 * Home: today's church times, today's Rosary with streak progress, and the daily examination question.
 * Everything else lives in the Rosary, Mass, Community, and Profile tabs.
 */
export function HomeDashboard({ initialData }: { initialData?: ScreenDataResponse }) {
  const { t } = useTranslation();
  const { language, locale } = useAppLanguage();
  const { rosaryArtStyle } = useRosaryArtStylePreference();
  const styles = useThemedStyles(styleSheet);
  const router = useRouter();
  const { profile } = useCurrentProfile();
  const conscience = useConscienceQuestion(initialData);
  const tourTarget = useTourTarget("tour-home");
  const [streakStatus, setStreakStatus] = useState<UserProgressStatus>("loading");
  const hasNoStreakData = streakStatus === "unavailable";

  const currentLocalDate = useCurrentLocalDate();
  const today = useMemo(() => localIsoDateToDate(currentLocalDate), [currentLocalDate]);
  const todayMysteryType = getTodayRosaryMysteryType(today);
  const rosaryContent = useMemo(() => getRosaryContent(language), [language]);
  const todayMysterySet = useMemo(
    () => getRosaryMysterySetFromContent(rosaryContent, todayMysteryType, rosaryArtStyle),
    [rosaryArtStyle, rosaryContent, todayMysteryType],
  );

  /** Starts the digital mystery set scheduled for the device-local weekday. */
  const prayTodaysDigitalRosary = useCallback(() => {
    router.push({
      pathname: "/rosary",
      params: { isDecade: "false", mysteryType: todayMysteryType, source: "today" },
    });
  }, [router, todayMysteryType]);

  /** Starts the localized video Rosary for the device-local weekday. */
  const prayTodaysVideoRosary = useCallback(() => {
    router.push({ pathname: "/rosary-video", params: { mysteryType: todayMysteryType } });
  }, [router, todayMysteryType]);

  return (
    <View accessibilityLabel={t("dashboard.accessibilityLabel")} style={styles.dashboard}>
      <View testID="church-today-strip-container">
        <ChurchTodayStrip />
      </View>
      {hasNoStreakData ? (
        <View testID="journey-welcome-container">
          <JourneyWelcomeCard displayName={profile?.displayName ?? null} gender={profile?.gender ?? null} />
        </View>
      ) : null}
      <View {...tourTarget} style={styles.primaryCard} testID="today-rosary-card-container">
        <MomentForPrayer
          mysteryImageSource={todayMysterySet.imageSource}
          mysteryTitle={todayMysterySet.title}
          onPrayDigital={prayTodaysDigitalRosary}
          onPrayVideo={prayTodaysVideoRosary}
          weekday={getWeekdayLabel(today, locale)}
        />
      </View>
      <View testID="streak-progress-container">
        <UserProgressSection errorFallback={<></>} initialData={initialData} onStatusChange={setStreakStatus} />
      </View>
      <View style={styles.primaryCard}>
        <ConscienceQuestionCard
          allQuestions={conscience.conscienceQuestions}
          allQuestionsError={conscience.conscienceQuestionsError}
          error={conscience.conscienceError}
          isLoadingAllQuestions={conscience.isLoadingConscienceQuestions}
          isLoading={conscience.isLoadingConscience}
          onRetry={() => void conscience.loadConscience()}
          onViewMore={() => void conscience.loadConscienceQuestions()}
          question={conscience.conscience}
        />
      </View>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  dashboard: {
    gap: theme.spacing[4],
    paddingBottom: theme.spacing[4],
  },
  primaryCard: {
    minWidth: theme.spacing[0],
    width: "100%",
  },
}));
