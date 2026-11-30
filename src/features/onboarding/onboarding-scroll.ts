import { createContext, useContext } from "react";
import type { View } from "react-native";

/** Lets a step ask the shared onboarding layout to scroll one of its views into sight. */
export type OnboardingScrollContextValue = {
  scrollToView: (view: View | null) => void;
};

export const OnboardingScrollContext = createContext<OnboardingScrollContextValue>({ scrollToView: () => undefined });

export function useOnboardingScroll(): OnboardingScrollContextValue {
  return useContext(OnboardingScrollContext);
}
