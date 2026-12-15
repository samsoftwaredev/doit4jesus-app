import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ChurchApiError } from "@/features/churches/churches.api";
import type { CurrentUserProfile } from "@/features/profile/profile.types";
import { AppLanguageProvider } from "@/localization";
import { AchievementProvider, useAchievement } from "@/features/achievements";

import { languageOnboardingStorageKey } from "./onboarding-language";
import { OnboardingApiError } from "./onboarding.api";
import { ProfileSetupScreen } from "./ProfileSetupScreen";

const mockCompleteOnboarding = jest.fn();
const mockGetCountries = jest.fn();
const mockGetRandomUsernames = jest.fn();
const mockReplaceProfile = jest.fn();
const mockRouterReplace = jest.fn();
const mockUpdateProfile = jest.fn();
const mockSearchChurches = jest.fn();
const mockCreateSubscription = jest.fn();
const mockGetSubscriptions = jest.fn();
const mockGetLocation = jest.fn();
const mockGetNearestPostalCode = jest.fn();
const mockResolvePostalCode = jest.fn();
const mockValidateUsername = jest.fn();
const mockGetItem = AsyncStorage.getItem as jest.MockedFunction<typeof AsyncStorage.getItem>;
const mockSetItem = AsyncStorage.setItem as jest.MockedFunction<typeof AsyncStorage.setItem>;

let mockCurrentProfile: CurrentUserProfile;
let mockChurchStepPending = false;
const mockSetChurchStepPending = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockRouterReplace }),
}));

jest.mock("@/features/profile", () => ({
  useCurrentProfile: () => ({
    churchStepPending: mockChurchStepPending,
    profile: mockCurrentProfile,
    replaceProfile: mockReplaceProfile,
    setChurchStepPending: mockSetChurchStepPending,
  }),
}));

jest.mock("@/features/profile/profile.api", () => {
  const actual = jest.requireActual("@/features/profile/profile.api");
  return {
    ...actual,
    updateCurrentUserProfile: (...args: unknown[]) => mockUpdateProfile(...args),
  };
});

jest.mock("@/features/churches/churches.api", () => ({
  ...jest.requireActual("@/features/churches/churches.api"),
  getNearestPostalCode: (...args: unknown[]) => mockGetNearestPostalCode(...args),
  resolvePostalCode: (...args: unknown[]) => mockResolvePostalCode(...args),
  createChurchSubscription: (...args: unknown[]) => mockCreateSubscription(...args),
  getChurchSubscriptions: (...args: unknown[]) => mockGetSubscriptions(...args),
  searchChurches: (...args: unknown[]) => mockSearchChurches(...args),
}));

jest.mock("@/features/churches/device-location", () => ({
  getDeviceLocation: (...args: unknown[]) => mockGetLocation(...args),
}));

jest.mock("@/features/guide-angel", () => {
  const { Text, View } = jest.requireActual("react-native");
  return {
    GuideMessage: ({ message, pose }: { message: string; pose: string }) => (
      <View testID={`mock-guide-${pose}`}>
        <Text>{message}</Text>
      </View>
    ),
  };
});

jest.mock("@/features/churches/components/ChurchDiscoveryGlobe", () => {
  const { View } = jest.requireActual("react-native");
  return { ChurchDiscoveryGlobe: () => <View testID="mock-church-globe" /> };
});

jest.mock("@/features/churches/components/ChurchMap", () => {
  const { Pressable, Text, View } = jest.requireActual("react-native");
  return {
    ChurchMap: ({ markers, onMoveUserLocation, onSelectChurch, selectedChurchIds, userLocation }: any) => (
      <View testID="mock-church-map">
        <Pressable
          onPress={() => void onMoveUserLocation({ latitude: 29.76321, longitude: -95.36327 })}
          testID="drag-pin"
        />
        {userLocation ? <Text>{`user ${userLocation.latitude},${userLocation.longitude}`}</Text> : null}
        {markers.map((marker: any) => (
          <Pressable key={marker.id} onPress={() => void onSelectChurch(marker.id)} testID={`map-marker-${marker.id}`}>
            <Text>{`${marker.name}${selectedChurchIds?.includes(marker.id) ? " (selected)" : ""}`}</Text>
          </Pressable>
        ))}
      </View>
    ),
  };
});

jest.mock("./onboarding.api", () => {
  const actual = jest.requireActual("./onboarding.api");
  return {
    ...actual,
    completeOnboarding: (...args: unknown[]) => mockCompleteOnboarding(...args),
    getCountries: (...args: unknown[]) => mockGetCountries(...args),
    getRandomUsernames: (...args: unknown[]) => mockGetRandomUsernames(...args),
    validateUsername: (...args: unknown[]) => mockValidateUsername(...args),
  };
});

const safeAreaMetrics = {
  frame: { height: 844, width: 390, x: 0, y: 0 },
  insets: { bottom: 0, left: 0, right: 0, top: 0 },
};

const baseProfile: CurrentUserProfile = {
  avatarUrl: null,
  countryCode: "US",
  countryName: "United States",
  createdAt: "2026-08-28T12:00:00.000Z",
  displayName: "Virgin Mary",
  gender: "male",
  leaderboardVisibility: "public",
  legalAcceptance: {
    accepted: true,
    acceptedAt: "2026-10-27T06:00:00.000Z",
    communityGuidelinesVersion: "2026-10-28",
    grandfathered: false,
    privacyVersion: "2026-12-14",
    required: false,
    termsVersion: "2026-10-28",
  },
  postalCode: null,
  preferredLanguage: "en",
  profileSetup: {
    complete: false,
    completedAt: null,
    missingFields: ["notifications"],
    nextStep: "notifications",
  },
  prayerMapVisibility: "aggregated",
  saintAvatarId: null,
  timezone: "America/Chicago",
  title: "Faithful Beginner",
  updatedAt: "2026-08-28T12:00:00.000Z",
  userId: "user-1",
  username: "VirginMary",
};

async function renderSetup(profile: CurrentUserProfile = baseProfile) {
  mockCurrentProfile = profile;
  return render(
    <AchievementProvider>
      <AppLanguageProvider>
        <SafeAreaProvider initialMetrics={safeAreaMetrics}>
          <ProfileSetupScreen />
          <QueuedAchievementProbe />
        </SafeAreaProvider>
      </AppLanguageProvider>
    </AchievementProvider>,
  );
}

/** Exposes the queued onboarding event so completion tests can verify its success boundary. */
function QueuedAchievementProbe() {
  const { achievement } = useAchievement();
  return <Text>{achievement?.type ?? "none"}</Text>;
}

describe("required profile setup", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockChurchStepPending = false;
    mockResolvePostalCode.mockResolvedValue({ latitude: 30.27, longitude: -97.74, postalCode: "78701" });
    mockGetItem.mockImplementation(async (key) => (String(key).includes("onboarding-language") ? "complete" : null));
    mockSetItem.mockResolvedValue();
    mockGetSubscriptions.mockResolvedValue([]);
    mockCreateSubscription.mockResolvedValue({ alreadySubscribed: false });
    mockSearchChurches.mockResolvedValue({
      data: [],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    mockCurrentProfile = baseProfile;
    mockGetCountries.mockResolvedValue({
      countries: [],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    mockGetRandomUsernames.mockResolvedValue([
      "faithful_clare1842",
      "monica_dove7391",
      "hopeful_pilgrim2318",
      "dominic_witness4430",
      "joyful_rosary8724",
    ]);
    mockValidateUsername.mockResolvedValue({
      available: true,
      normalizedUsername: "joyful_clare",
      reason: null,
      suggestions: [],
      username: "joyful_clare",
      valid: true,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("asks for language first, translates immediately, and resumes the server step after confirmation", async () => {
    mockGetItem.mockResolvedValue(null);
    const incomplete = {
      ...baseProfile,
      displayName: null,
      profileSetup: {
        complete: false,
        completedAt: null,
        missingFields: ["displayName"],
        nextStep: "displayName",
      },
    } satisfies CurrentUserProfile;

    await renderSetup(incomplete);

    expect(await screen.findByRole("header", { name: "Choose your language" })).toBeTruthy();
    expect(screen.getByLabelText("Step 1 of 6")).toBeTruthy();
    expect(screen.getByText("Hi, I'm Gabi, your guide! Pick your language and I'll show you around.")).toBeTruthy();
    expect(screen.getByTestId("mock-guide-wave")).toBeTruthy();

    await fireEvent.press(screen.getByRole("radio", { name: "Español" }));
    expect(await screen.findByRole("header", { name: "Elige tu idioma" })).toBeTruthy();

    await fireEvent.press(screen.getByText("Continuar"));

    expect(await screen.findByRole("header", { name: "¿Cuál es tu nombre y apellido?" })).toBeTruthy();
    expect(mockSetItem).toHaveBeenCalledWith(languageOnboardingStorageKey(baseProfile.userId), "complete");
    expect(screen.getByLabelText("Paso 2 de 6")).toBeTruthy();
  });

  it("resumes at the server-provided country step and preserves earlier values when going back", async () => {
    await renderSetup({
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["country"], nextStep: "country" },
    });

    expect(screen.getByText("Which country will you represent?")).toBeTruthy();
    expect(screen.getByText("Where are you praying from? Choose your country and join the team!")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Previous setup step"));

    expect(screen.getByText("Who do you identify as?")).toBeTruthy();
    expect(screen.getByText("Pick the companion who will walk with you on your journey.")).toBeTruthy();
  });

  it("requires first and last names, explains invalid input, and saves a normalized name", async () => {
    const incomplete = {
      ...baseProfile,
      countryCode: null,
      countryName: null,
      displayName: null,
      gender: null,
      profileSetup: {
        complete: false,
        completedAt: null,
        missingFields: ["displayName", "username", "gender", "country"],
        nextStep: "displayName",
      },
      username: null,
    } satisfies CurrentUserProfile;
    mockUpdateProfile.mockResolvedValue({
      ...incomplete,
      displayName: "Virgin Mary",
      profileSetup: {
        ...incomplete.profileSetup,
        missingFields: ["username", "gender", "country"],
        nextStep: "username",
      },
    });
    await renderSetup(incomplete);

    await fireEvent.changeText(screen.getByLabelText("Display Name"), "Virgin3 Mary");
    expect(await screen.findByText("Your name cannot contain numbers.")).toBeTruthy();
    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(true);

    await fireEvent.changeText(screen.getByLabelText("Display Name"), "Virgin");
    expect(await screen.findByText("Enter both your first and last name, separated by a space.")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Display Name"), "  Virgin   Mary  ");
    await fireEvent.press(screen.getByTestId("profile-setup-next"));

    await waitFor(() => expect(mockUpdateProfile).toHaveBeenCalledWith({ displayName: "Virgin Mary" }));
    expect(await screen.findByText("Choose your username")).toBeTruthy();
  });

  it("debounces authoritative username validation before PATCHing", async () => {
    jest.useFakeTimers();
    const profile = {
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["username"], nextStep: "username" },
      username: null,
    } satisfies CurrentUserProfile;
    mockUpdateProfile.mockResolvedValue({ ...profile, username: "joyful_clare" });
    await renderSetup(profile);

    await fireEvent.changeText(screen.getByLabelText("Username"), "joyful_clare");
    expect(mockValidateUsername).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(999);
      await Promise.resolve();
    });
    expect(mockValidateUsername).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
      await Promise.resolve();
    });

    expect(mockValidateUsername).toHaveBeenCalledWith("joyful_clare", expect.any(AbortSignal));
    expect(screen.getByText("Username is available.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("profile-setup-next"));
    expect(mockUpdateProfile).toHaveBeenCalledWith({ username: "joyful_clare" });
    jest.useRealTimers();
  });

  it("prefills the first generated username and revalidates it before enabling Continue", async () => {
    jest.useFakeTimers();
    const profile = {
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["username"], nextStep: "username" },
      username: null,
    } satisfies CurrentUserProfile;
    mockValidateUsername.mockResolvedValue({
      available: true,
      normalizedUsername: "faithful_clare1842",
      reason: null,
      suggestions: [],
      username: "faithful_clare1842",
      valid: true,
    });

    await renderSetup(profile);

    expect(await screen.findByDisplayValue("faithful_clare1842")).toBeTruthy();
    expect(mockGetRandomUsernames).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(true);

    await act(async () => {
      jest.advanceTimersByTime(1000);
      await Promise.resolve();
    });

    expect(mockValidateUsername).toHaveBeenCalledWith("faithful_clare1842", expect.any(AbortSignal));
    expect(screen.getByText("Username is available.")).toBeTruthy();
    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(false);
  });

  it("does not replace a username entered while generation is pending", async () => {
    let resolveUsernames: (usernames: string[]) => void = () => undefined;
    mockGetRandomUsernames.mockReturnValue(
      new Promise<string[]>((resolve) => {
        resolveUsernames = resolve;
      }),
    );
    const profile = {
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["username"], nextStep: "username" },
      username: null,
    } satisfies CurrentUserProfile;

    await renderSetup(profile);
    const input = await screen.findByLabelText("Username");
    await fireEvent.changeText(input, "manual_pilgrim");
    await act(async () => resolveUsernames(["faithful_clare1842"]));

    expect(screen.getByLabelText("Username").props.value).toBe("manual_pilgrim");
  });

  it("keeps manual username entry available when generation fails", async () => {
    jest.useFakeTimers();
    mockGetRandomUsernames.mockRejectedValue(new Error("offline"));
    const profile = {
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["username"], nextStep: "username" },
      username: null,
    } satisfies CurrentUserProfile;

    await renderSetup(profile);
    const input = await screen.findByLabelText("Username");
    await waitFor(() => expect(mockGetRandomUsernames).toHaveBeenCalledTimes(1));
    expect(input.props.value).toBe("");
    expect(screen.queryByText("We couldn't check this username. Try again.")).toBeNull();

    await fireEvent.changeText(input, "manual_pilgrim");
    await act(async () => {
      jest.advanceTimersByTime(1000);
      await Promise.resolve();
    });
    expect(mockValidateUsername).toHaveBeenCalledWith("manual_pilgrim", expect.any(AbortSignal));
  });

  it("preserves a saved username without requesting a generated replacement", async () => {
    await renderSetup({
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["username"], nextStep: "username" },
    });

    expect(await screen.findByDisplayValue("VirginMary")).toBeTruthy();
    expect(mockGetRandomUsernames).not.toHaveBeenCalled();
  });

  it("keeps the username stable until the user selects a backend suggestion", async () => {
    jest.useFakeTimers();
    const profile = {
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["username"], nextStep: "username" },
      username: null,
    } satisfies CurrentUserProfile;
    mockValidateUsername
      .mockRejectedValueOnce(
        new OnboardingApiError("Username unavailable", 409, "USERNAME_TAKEN", ["virgin_mary_123", "virgin_mary_456"]),
      )
      .mockResolvedValueOnce({
        available: true,
        normalizedUsername: "virgin_mary_123",
        reason: null,
        suggestions: [],
        username: "virgin_mary_123",
        valid: true,
      });

    await renderSetup(profile);

    expect(screen.getByLabelText("Username").props.value).toBe("faithful_clare1842");
    await fireEvent.changeText(screen.getByLabelText("Username"), "VirginMary");

    await act(async () => {
      jest.advanceTimersByTime(1000);
      await Promise.resolve();
    });

    expect(mockValidateUsername).toHaveBeenCalledWith("VirginMary", expect.any(AbortSignal));
    expect(screen.getByLabelText("Username").props.value).toBe("VirginMary");
    expect(screen.getByText("Suggestions")).toBeTruthy();
    expect(screen.getByRole("button", { name: "virgin_mary_123" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "virgin_mary_456" })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "virgin_mary_456" }));
    expect(screen.getByLabelText("Username").props.value).toBe("virgin_mary_456");
    jest.useRealTimers();
  });

  const stCharles = {
    addressLine1: "1 Main St",
    addressLine2: null,
    city: "Austin",
    countryCode: "US",
    dioceseId: null,
    dioceseName: null,
    directoryVerificationStatus: "verified",
    distanceMiles: 1,
    id: "church-1",
    latitude: 30,
    longitude: -97,
    name: "St. Charles",
    postalCode: "78701",
    regionName: "Texas",
    scheduleStatus: "verified",
    timezone: "America/Chicago",
  };
  const completeProfile = {
    ...baseProfile,
    profileSetup: { complete: true, completedAt: "2026-08-28T13:00:00.000Z", missingFields: [], nextStep: null },
  } satisfies CurrentUserProfile;

  /** Renders the setup at the country step and advances to the final church step. */
  async function openChurchStep() {
    await renderSetup({
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["country"], nextStep: "country" },
    });
    await fireEvent.press(screen.getByTestId("profile-setup-next"));
    expect(await screen.findByText("Find your church")).toBeTruthy();
  }

  it("saves the country and continues to the church step instead of finishing", async () => {
    mockGetCountries.mockResolvedValue({
      countries: [{ code: "MX", latitude: null, longitude: null, name: "Mexico" }],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    mockUpdateProfile.mockResolvedValue({ ...baseProfile, countryCode: "MX", countryName: "Mexico" });
    await renderSetup({
      ...baseProfile,
      profileSetup: { complete: false, completedAt: null, missingFields: ["country"], nextStep: "country" },
    });

    await fireEvent.press(screen.getByLabelText("Country, United States"));
    await fireEvent.changeText(screen.getByLabelText("Search countries"), "Mexico");
    await fireEvent.press(await screen.findByLabelText("Mexico"));
    await fireEvent.press(screen.getByTestId("profile-setup-next"));

    await waitFor(() => expect(mockUpdateProfile).toHaveBeenCalledWith({ countryCode: "MX" }));
    expect(await screen.findByText("Find your church")).toBeTruthy();
    expect(mockCompleteOnboarding).not.toHaveBeenCalled();
    expect(mockSetChurchStepPending).toHaveBeenCalledWith(true);
    expect(mockSetChurchStepPending.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpdateProfile.mock.invocationCallOrder[0],
    );
  });

  it("resumes at the church step when the server already marked the profile complete", async () => {
    mockChurchStepPending = true;
    await renderSetup(completeProfile);

    expect(await screen.findByText("Find your church")).toBeTruthy();
    expect(screen.getByText(/Last step! Pick your church/)).toBeTruthy();
    expect(screen.getByTestId("mock-guide-cheer")).toBeTruthy();
    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(true);
  });

  it("requires at least one church, then follows it and completes onboarding", async () => {
    mockSearchChurches.mockResolvedValue({
      data: [stCharles],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    mockCompleteOnboarding.mockResolvedValue({ profile: completeProfile });
    await openChurchStep();

    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    expect(mockSearchChurches).toHaveBeenCalledWith(expect.objectContaining({ postalCode: "78701", radiusMiles: 25 }));
    await fireEvent.press(await screen.findByLabelText("St. Charles, 1 Main St, Austin, Texas"));
    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(false);

    await fireEvent.press(screen.getByTestId("profile-setup-next"));
    await waitFor(() => expect(mockRouterReplace).toHaveBeenCalledWith("/"));
    expect(mockCreateSubscription).toHaveBeenCalledWith({ churchId: "church-1" });
    expect(mockCompleteOnboarding).toHaveBeenCalledTimes(1);
    expect(mockSetChurchStepPending).toHaveBeenCalledWith(false);
    expect(screen.getByText("onboarding-complete")).toBeTruthy();
  });

  it("uses the device location to show the user and nearby churches on the map", async () => {
    mockGetLocation.mockResolvedValue({ latitude: 30.27, longitude: -97.74, status: "ok" });
    mockGetNearestPostalCode.mockResolvedValue({
      distanceMiles: 0.4,
      latitude: 30.27,
      longitude: -97.74,
      postalCode: "78701",
    });
    mockSearchChurches.mockResolvedValue({
      data: [stCharles],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    await openChurchStep();

    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));

    expect(await screen.findByLabelText("St. Charles, 1 Main St, Austin, Texas")).toBeTruthy();
    expect(mockGetNearestPostalCode).toHaveBeenCalledWith(30.27, -97.74);
    expect(mockSearchChurches).toHaveBeenCalledWith(expect.objectContaining({ postalCode: "78701" }));
    expect(screen.getByText("user 30.27,-97.74")).toBeTruthy();
    expect(screen.getByTestId("map-marker-church-1")).toBeTruthy();
  });

  it("searches around the pin after it is dragged to another area", async () => {
    mockGetLocation.mockResolvedValue({ latitude: 30.27, longitude: -97.74, status: "ok" });
    mockGetNearestPostalCode
      .mockResolvedValueOnce({ postalCode: "78701" })
      .mockResolvedValueOnce({ postalCode: "77002" });
    mockSearchChurches.mockResolvedValue({
      data: [stCharles],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    await openChurchStep();
    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));

    await fireEvent.press(await screen.findByTestId("drag-pin"));

    expect(mockGetNearestPostalCode).toHaveBeenLastCalledWith(29.763, -95.363);
    expect(mockSearchChurches).toHaveBeenLastCalledWith(expect.objectContaining({ postalCode: "77002" }));
    expect(screen.getByText("user 29.763,-95.363")).toBeTruthy();
  });

  it("selects a church by tapping its map marker, which enables Finish", async () => {
    mockGetLocation.mockResolvedValue({ latitude: 30.27, longitude: -97.74, status: "ok" });
    mockGetNearestPostalCode.mockResolvedValue({
      distanceMiles: 0.4,
      latitude: 30.27,
      longitude: -97.74,
      postalCode: "78701",
    });
    mockSearchChurches.mockResolvedValue({
      data: [stCharles],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    await openChurchStep();
    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));
    await fireEvent.press(await screen.findByTestId("map-marker-church-1"));

    expect(screen.getByText("St. Charles (selected)")).toBeTruthy();
    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(false);
  });

  it("falls back to manual search when no supported area is near the position", async () => {
    mockGetLocation.mockResolvedValue({ latitude: 0, longitude: 0, status: "ok" });
    mockGetNearestPostalCode.mockRejectedValue(new ChurchApiError("none", 404, null));
    await openChurchStep();

    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));

    expect(await screen.findByText(/supported area near you/)).toBeTruthy();
    expect(screen.getByLabelText("Search by ZIP, church name, or address")).toBeTruthy();
  });

  it("falls back to manual search when location is denied, without blocking", async () => {
    mockGetLocation.mockResolvedValue({ status: "denied" });
    await openChurchStep();

    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));

    expect(await screen.findByText(/Location access is off/)).toBeTruthy();
    expect(screen.getByLabelText("Search by ZIP, church name, or address")).toBeTruthy();
    expect(mockSearchChurches).not.toHaveBeenCalled();
  });

  it("keeps the church step retryable when following fails or completion fails", async () => {
    mockGetSubscriptions.mockResolvedValue([{ church: stCharles, churchId: "church-1" }]);
    mockCreateSubscription.mockRejectedValueOnce(new Error("offline"));
    mockCompleteOnboarding.mockRejectedValue(new Error("offline"));
    await openChurchStep();
    expect(await screen.findByLabelText("St. Charles, 1 Main St, Austin, Texas")).toBeTruthy();

    // Already followed, so nothing to create; completion itself fails.
    await fireEvent.press(screen.getByTestId("profile-setup-next"));
    expect(
      await screen.findByText(
        "We couldn't complete your setup. Your previous answers are still saved. Please try again.",
      ),
    ).toBeTruthy();
    expect(mockCreateSubscription).not.toHaveBeenCalled();
    expect(mockRouterReplace).not.toHaveBeenCalled();
    expect(screen.getByTestId("profile-setup-next").props.accessibilityState.disabled).toBe(false);
  });

  it("stays on the step with an error when following a church fails", async () => {
    mockSearchChurches.mockResolvedValue({
      data: [stCharles],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    mockCreateSubscription.mockRejectedValue(new Error("offline"));
    await openChurchStep();
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    await fireEvent.press(await screen.findByLabelText("St. Charles, 1 Main St, Austin, Texas"));
    await fireEvent.press(screen.getByTestId("profile-setup-next"));

    expect(await screen.findByText("We couldn’t save your churches. Please try again.")).toBeTruthy();
    expect(mockCompleteOnboarding).not.toHaveBeenCalled();
  });

  it("shows the globe with a search bar first, then the map of the searched area", async () => {
    mockSearchChurches.mockResolvedValue({
      data: [stCharles],
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    await openChurchStep();

    expect(screen.getByTestId("mock-church-globe")).toBeTruthy();
    expect(screen.queryByTestId("mock-church-map")).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));

    expect(await screen.findByTestId("mock-church-map")).toBeTruthy();
    expect(mockResolvePostalCode).toHaveBeenCalledWith("78701");
    expect(screen.queryByTestId("mock-church-globe")).toBeNull();
  });

  it("explains when the ZIP code is not supported instead of a generic error", async () => {
    mockResolvePostalCode.mockRejectedValue(new ChurchApiError("not supported", 404, "NOT_FOUND"));
    await openChurchStep();

    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "00000");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));

    expect(await screen.findByText(/We don’t have that ZIP code yet/)).toBeTruthy();
    expect(mockSearchChurches).not.toHaveBeenCalled();
  });

  it("pins the Finish button in a sticky footer on the church step only", async () => {
    await openChurchStep();
    expect(screen.getByTestId("profile-setup-sticky-footer")).toBeTruthy();
    expect(screen.getByTestId("profile-setup-next")).toBeTruthy();
  });

  it("shows a toast when the user tries to select more than three churches", async () => {
    const churches = [1, 2, 3, 4].map((n) => ({
      ...stCharles,
      id: `church-${n}`,
      name: `Church ${n}`,
    }));
    mockSearchChurches.mockResolvedValue({
      data: churches,
      meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 },
    });
    await openChurchStep();
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));

    for (const n of [1, 2, 3]) {
      await fireEvent.press(await screen.findByLabelText(`Church ${n}, 1 Main St, Austin, Texas`));
    }
    expect(screen.queryByText(/You can follow up to 3 churches/)).toBeNull();
    await fireEvent.press(await screen.findByLabelText("Church 4, 1 Main St, Austin, Texas"));

    expect(await screen.findByText(/You can follow up to 3 churches/)).toBeTruthy();
  });
});
