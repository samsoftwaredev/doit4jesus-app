import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { CurrentUserProfile } from "@/features/profile";
import { ProfileSettingsScreen } from "@/features/profile/ProfileSettingsScreen";

const mockPush = jest.fn();
const mockFetchProfile = jest.fn();
const mockUpdateProfile = jest.fn();
const mockDeleteProfile = jest.fn();
const mockSignOut = jest.fn();
const mockGetAppleDeletionAuthorizationCode = jest.fn();
const safeAreaMetrics = {
  frame: { height: 844, width: 390, x: 0, y: 0 },
  insets: { bottom: 0, left: 0, right: 0, top: 0 },
};

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("@/features/auth", () => ({
  getAppleDeletionAuthorizationCode: (...args: unknown[]) => mockGetAppleDeletionAuthorizationCode(...args),
  useAuth: () => ({ configurationError: null }),
}));

jest.mock("@/features/profile", () => ({
  deleteCurrentUserProfile: (...args: unknown[]) => mockDeleteProfile(...args),
  fetchCurrentUserProfile: (...args: unknown[]) => mockFetchProfile(...args),
  updateCurrentUserProfile: (...args: unknown[]) => mockUpdateProfile(...args),
  revokeAppleCredential: jest.fn(),
}));

jest.mock("./components/ProfileProgressSection", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { ProfileProgressSection: () => <Text>Badges and Progress</Text> };
});

const mockStartGuideTour = jest.fn();
jest.mock("@/features/guide-angel/tour/TourContext", () => ({
  useGuideTour: () => ({ isActive: false, start: mockStartGuideTour }),
  useTourTarget: () => ({ collapsable: false, ref: jest.fn() }),
}));

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signOut: (...args: unknown[]) => mockSignOut(...args),
    },
  },
}));

const profile: CurrentUserProfile = {
  avatarUrl: "https://example.com/avatar.png",
  countryCode: "US",
  countryName: "United States",
  createdAt: "2026-08-22T15:28:02.335433+00:00",
  displayName: "Test User",
  gender: "male",
  leaderboardVisibility: "public",
  legalAcceptance: {
    accepted: false,
    acceptedAt: null,
    communityGuidelinesVersion: "2026-10-28",
    grandfathered: true,
    privacyVersion: "2026-12-14",
    required: false,
    termsVersion: "2026-10-28",
  },
  postalCode: null,
  preferredLanguage: "en",
  profileSetup: { complete: true, completedAt: "2026-08-22T15:28:02.335433+00:00", missingFields: [], nextStep: null },
  prayerMapVisibility: "aggregated",
  saintAvatarId: null,
  timezone: "America/Chicago",
  title: "Faithful Beginner",
  updatedAt: "2026-08-22T15:28:02.335433+00:00",
  userId: "9629e3e7-72dc-4bb1-94d3-b5a2bdd9f002",
  username: "testuser",
};

async function renderProfile() {
  mockFetchProfile.mockResolvedValue(profile);
  await render(
    <SafeAreaProvider initialMetrics={safeAreaMetrics}>
      <ProfileSettingsScreen />
    </SafeAreaProvider>,
  );
  await screen.findAllByText("Test User");
}

describe("Profile settings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchProfile.mockReset();
    mockUpdateProfile.mockReset();
    mockDeleteProfile.mockResolvedValue(undefined);
    mockGetAppleDeletionAuthorizationCode.mockResolvedValue(null);
    mockSignOut.mockResolvedValue({ error: null });
  });

  it("renders the API profile, country, account controls, and no deferred preferences", async () => {
    await renderProfile();

    expect(screen.getByText("Profile & Settings")).toBeTruthy();
    expect(screen.getByText("Manage your profile, appearance, support, and account.")).toBeTruthy();
    expect(screen.getAllByText("USA")).toHaveLength(2);
    expect(screen.getByLabelText("Gender, Male")).toBeTruthy();
    expect(screen.getByText("Contact Support")).toBeTruthy();
    expect(screen.getByText("Privacy Policy")).toBeTruthy();
    expect(screen.getByText("Terms of Service")).toBeTruthy();
    expect(screen.getByText("Community Guidelines")).toBeTruthy();
    expect(screen.getByText("App Version")).toBeTruthy();
    expect(screen.getByText("Sign Out")).toBeTruthy();
    expect(screen.getByText("Delete Account")).toBeTruthy();
    expect(screen.getAllByText("Appearance")[0]).toBeTruthy();
    expect(screen.getByLabelText("Appearance, System (Dark)")).toBeTruthy();
  });

  it("places badges and progress cards between the hero and the Profile section", async () => {
    await renderProfile();

    const tree = JSON.stringify(screen.toJSON());
    const hero = tree.indexOf("Test User");
    const progress = tree.indexOf("Badges and Progress");
    const profileSection = tree.indexOf('"Profile"');
    expect(hero).toBeGreaterThan(-1);
    expect(progress).toBeGreaterThan(hero);
    expect(profileSection).toBeGreaterThan(progress);
  });

  it("lets the user replay Gabi's tour from the About section", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByText("Take the tour again with Gabi"));

    expect(mockStartGuideTour).toHaveBeenCalledTimes(1);
  });

  it("places the destructive account action in the final danger zone", async () => {
    await renderProfile();

    const accountHeading = screen.getByText("Account");
    const dangerZoneHeading = screen.getByText("Danger Zone");
    const signOut = screen.getByLabelText("Sign Out");
    const deleteAccount = screen.getByLabelText("Delete Account");
    const buttons = screen.getAllByRole("button");

    expect(accountHeading.props.children).toBe("Account");
    expect(dangerZoneHeading.props.children).toBe("Danger Zone");
    expect(signOut).toBeTruthy();
    expect(deleteAccount).toBeTruthy();
    expect(buttons.at(-1)).toBe(deleteAccount);
  });

  it("opens Appearance settings from its current theme summary", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByLabelText("Appearance, System (Dark)"));

    expect(mockPush).toHaveBeenCalledWith("/settings");
  });

  it("edits only the display name", async () => {
    mockUpdateProfile.mockResolvedValue({ ...profile, displayName: "Virgin Mary" });
    await renderProfile();

    await fireEvent.press(screen.getByLabelText("Name, Test User"));
    expect(await screen.findByText("Edit Name")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Display name"), "Virgin Mary");
    await fireEvent.press(screen.getByText("Save"));

    await waitFor(() => {
      expect(mockUpdateProfile).toHaveBeenCalledWith({ displayName: "Virgin Mary" });
    });
    expect(await screen.findAllByText("Virgin Mary")).toHaveLength(2);
  });

  it("changes gender through the selection sheet", async () => {
    mockUpdateProfile.mockResolvedValue({ ...profile, gender: "female" });
    await renderProfile();

    await fireEvent.press(screen.getByLabelText("Gender, Male"));
    expect(await screen.findByLabelText("Female")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Female"));

    await waitFor(() => {
      expect(mockUpdateProfile).toHaveBeenCalledWith({ gender: "female" });
    });
    expect(await screen.findByLabelText("Gender, Female")).toBeTruthy();
  });

  it("opens the local saint selector and saves the selected saint UUID", async () => {
    const saintAvatarId = "a1000000-0000-4000-8000-000000000002";
    mockUpdateProfile.mockResolvedValue({ ...profile, saintAvatarId });
    await renderProfile();

    await fireEvent.press(screen.getAllByLabelText("Change profile avatar")[1]);
    expect(await screen.findByText("Choose Your Saint")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("St. Joseph"));

    await waitFor(() => {
      expect(mockUpdateProfile).toHaveBeenCalledWith({ saintAvatarId });
    });
  });

  it("opens support, legal, and About Us links externally", async () => {
    const openUrl = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    await renderProfile();

    await fireEvent.press(screen.getByText("Contact Support"));
    await waitFor(() => {
      expect(openUrl).toHaveBeenCalledWith("mailto:admin@doit4jesus.com?subject=Do%20It%20for%20Jesus%20Support");
    });

    await fireEvent.press(screen.getByText("Privacy Policy"));
    await fireEvent.press(screen.getByText("Terms of Service"));
    expect(openUrl).toHaveBeenCalledWith("https://www.doitforjesus.com/privacy-policy");
    expect(openUrl).toHaveBeenCalledWith("https://www.doitforjesus.com/terms-of-service");

    await fireEvent.press(screen.getByText("About Us"));
    expect(openUrl).toHaveBeenCalledWith("https://www.doitforjesus.com/about");
    expect(mockPush).not.toHaveBeenCalledWith("/about");
    openUrl.mockRestore();
  });

  it("signs out and prevents duplicate requests", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByText("Sign Out"));
    await fireEvent.press(screen.getByText("Sign Out"));

    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("opens an accessible dialog before permanently deleting the profile, then signs out", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByText("Delete Account"));
    expect(await screen.findByRole("header", { name: "Delete account?" })).toBeTruthy();
    expect(
      screen.getByText("This permanently deletes your Do It for Jesus profile and cannot be undone."),
    ).toBeTruthy();
    expect(mockDeleteProfile).not.toHaveBeenCalled();

    await act(async () => {
      await fireEvent.press(screen.getAllByRole("button", { name: "Delete Account" }).at(-1)!);
    });

    await waitFor(() => {
      expect(mockDeleteProfile).toHaveBeenCalledTimes(1);
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
  });

  it("shows a recoverable profile error without hiding static settings", async () => {
    mockFetchProfile.mockRejectedValue(new Error("Network unavailable"));
    await render(
      <SafeAreaProvider initialMetrics={safeAreaMetrics}>
        <ProfileSettingsScreen />
      </SafeAreaProvider>,
    );

    expect(await screen.findByText("We couldn't load your profile.")).toBeTruthy();
    expect(screen.getByText("Contact Support")).toBeTruthy();
    expect(screen.getByText("Try again")).toBeTruthy();
    const signOutButtons = screen.getAllByRole("button", { name: "Sign Out" });
    expect(signOutButtons).toHaveLength(2);

    await fireEvent.press(signOutButtons[0]);

    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
