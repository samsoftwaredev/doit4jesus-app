import { View } from "react-native";

import {
  ActivityPointsModal,
  HolyProgressCard,
  LevelProgressCard,
  ProgressCardsCarousel,
} from "@/features/dashboard/components";
import { useDashboardProgress } from "@/features/dashboard/hooks";
import { useTourTarget } from "@/features/guide-angel/tour/TourContext";
import { EarnedBadgesSection } from "@/features/progress";
import { theme } from "@/theme/tokens";

import type { Gender } from "../profile.types";

/** Badges plus Holy Progress / Level Progress cards, shown between the profile hero and the settings sections. */
export function ProfileProgressSection({ gender }: { gender: Gender | null }) {
  const progress = useDashboardProgress();
  const tourTarget = useTourTarget("tour-profile");

  return (
    <View {...tourTarget} style={{ gap: theme.spacing[4] }} testID="profile-progress-section">
      <EarnedBadgesSection />
      {progress.progressNotFound ? null : (
        <ProgressCardsCarousel
          holyProgressCard={
            <>
              <HolyProgressCard
                detailsError={progress.holyDetailsError}
                isLoadingDetails={progress.isLoadingHolyDetails}
                isLoadingProgress={progress.isLoadingProgress}
                isLoadingStats={progress.isLoadingStats}
                levelCatalog={progress.levelCatalog}
                onViewActivityPoints={progress.openActivityPoints}
                progress={progress.progress}
                progressError={progress.progressError}
                recentRosaryActivities={progress.recentRosaryActivities}
                rosaryStats={progress.rosaryStats}
                statsError={progress.statsError}
              />
              <ActivityPointsModal onClose={progress.closeActivityPoints} visible={progress.isActivityPointsVisible} />
            </>
          }
          levelProgressCard={
            <LevelProgressCard
              gender={gender}
              isLoading={progress.isLoadingProgress}
              levelCatalog={progress.levelCatalog}
              progress={progress.progress}
              progressError={progress.progressError}
            />
          }
        />
      )}
    </View>
  );
}
