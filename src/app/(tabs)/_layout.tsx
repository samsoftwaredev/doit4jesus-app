import { useCallback } from "react";
import { View } from "react-native";

import { ResponsiveTabs } from "@/components/navigation";
import { markGuideTourSeen } from "@/features/guide-angel";
import { GuidedTourOverlay, TourAutoStart, TourProvider } from "@/features/guide-angel/tour";
import { useCurrentProfile } from "@/features/profile";

/** Installs the adaptive authenticated tab navigator and Gabi's guided tour for this route group. */
export default function TabLayout() {
  const { profile } = useCurrentProfile();
  const userId = profile?.userId;
  const rememberTourSeen = useCallback(() => {
    if (userId) void markGuideTourSeen(userId);
  }, [userId]);

  return (
    <TourProvider onFinish={rememberTourSeen}>
      <View style={{ flex: 1 }}>
        <ResponsiveTabs />
        <TourAutoStart />
        <GuidedTourOverlay />
      </View>
    </TourProvider>
  );
}
