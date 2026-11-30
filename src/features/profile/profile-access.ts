import type { CurrentUserProfile } from "./profile.types";

export type ProfileAccessState = "complete" | "error" | "legal" | "loading" | "onboarding";

export function getProfileAccessState({
  churchStepPending = false,
  error,
  isLoading,
  profile,
}: {
  churchStepPending?: boolean;
  error: string | null;
  isLoading: boolean;
  profile: CurrentUserProfile | null;
}): ProfileAccessState {
  if (isLoading) return "loading";
  if (profile?.legalAcceptance.required === true) return "legal";
  if (profile?.profileSetup.complete === true) return churchStepPending ? "onboarding" : "complete";
  if (profile?.profileSetup.complete === false) return "onboarding";
  return error ? "error" : "loading";
}
