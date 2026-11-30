import { useEffect } from "react";

import { useCurrentProfile } from "@/features/profile";

import { readGuideTourSeen } from "../guide-progress";
import { useTourInternals } from "./TourContext";

/**
 * Starts the tour once per user per device, after onboarding (including the church step) is finished.
 * An unreadable saved flag counts as seen, so a storage problem never traps anyone in a tour.
 */
export function TourAutoStart() {
  const { churchStepPending, profile } = useCurrentProfile();
  const { start, stepIndex } = useTourInternals();
  const userId = profile?.userId;
  const isEligible = Boolean(profile?.profileSetup.complete) && !churchStepPending;
  const isRunning = stepIndex !== null;

  useEffect(
    /** Checks the saved flag once the profile is ready, and never interrupts a tour already running. */
    function startOnFirstVisit() {
      if (!userId || !isEligible || isRunning) return;
      let active = true;
      void readGuideTourSeen(userId).then((seen) => {
        if (active && !seen) start();
      });
      return () => {
        active = false;
      };
    },
    // `isRunning` is intentionally excluded: finishing the tour must not trigger another check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isEligible, start, userId],
  );

  return null;
}
