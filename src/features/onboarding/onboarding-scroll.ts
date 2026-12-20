import type { ViewInstance } from "@/components/native-instances";
import { createContext, useContext } from "react";

/** Lets a step ask the shared onboarding layout to scroll one of its views into sight. */
export type OnboardingScrollContextValue = {
  scrollToView: (view: ViewInstance | null) => void;
};

export const OnboardingScrollContext = createContext<OnboardingScrollContextValue>({ scrollToView: () => undefined });

export function useOnboardingScroll(): OnboardingScrollContextValue {
  return useContext(OnboardingScrollContext);
}
