/* eslint-disable @typescript-eslint/no-require-imports -- Jest mocks load React Native components lazily. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { ChurchesScreen } from "./ChurchesScreen";

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockResolvePostalCode = jest.fn();
const mockSearchChurches = jest.fn();
const mockGetChurchDetails = jest.fn();
const mockToggleSelectedChurch = jest.fn();
const mockClearError = jest.fn();
const mockGetLocation = jest.fn();
const mockGetNearestPostalCode = jest.fn();
let mockSetup: Record<string, unknown>;

jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack, push: mockPush }) }));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual<typeof import("react-native-safe-area-context")>("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ bottom: 24, left: 0, right: 0, top: 0 }),
}));
jest.mock("../churches.api", () => ({
  ChurchApiError: class ChurchApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
  getChurchDetails: (...args: unknown[]) => mockGetChurchDetails(...args),
  getNearestPostalCode: (...args: unknown[]) => mockGetNearestPostalCode(...args),
  resolvePostalCode: (...args: unknown[]) => mockResolvePostalCode(...args),
  searchChurches: (...args: unknown[]) => mockSearchChurches(...args),
}));
jest.mock("../device-location", () => ({
  getDeviceLocation: (...args: unknown[]) => mockGetLocation(...args),
}));
jest.mock("../components", () => ({
  ChurchDiscoveryGlobe: () => {
    const { Text, View } = require("react-native");
    return (
      <View accessibilityLabel="Church discovery globe">
        <Text>3D globe</Text>
      </View>
    );
  },
  ChurchMap: ({
    markers,
    onMoveUserLocation,
    onSelectChurch,
    userLocation,
  }: {
    markers: { id: string; name: string }[];
    onMoveUserLocation: (point: { latitude: number; longitude: number }) => void;
    onSelectChurch: (id: string) => void;
    userLocation: { latitude: number; longitude: number } | null;
  }) => {
    const { Pressable, Text, View } = require("react-native");
    return (
      <View accessibilityLabel="Church results map">
        {userLocation ? <Text>{`pin ${userLocation.latitude},${userLocation.longitude}`}</Text> : null}
        <Pressable
          accessibilityLabel="Drag pin"
          accessibilityRole="button"
          onPress={() => void onMoveUserLocation({ latitude: 29.76321, longitude: -95.36327 })}
        />
        {markers.map((marker) => (
          <Pressable
            accessibilityLabel={`Map marker ${marker.name}`}
            accessibilityRole="button"
            key={marker.id}
            onPress={() => onSelectChurch(marker.id)}
          >
            <Text>{marker.name}</Text>
          </Pressable>
        ))}
      </View>
    );
  },
  ChurchSearchToolbar: ({
    canShowMap,
    errorMessage,
    hasSearched,
    onChangeText,
    onSearch,
    onViewChange,
    searchTerm,
    view,
  }: {
    canShowMap: boolean;
    errorMessage: string | null;
    hasSearched: boolean;
    onChangeText: (value: string) => void;
    onSearch: () => void;
    onViewChange: (view: "list" | "map") => void;
    searchTerm: string;
    view: "list" | "map";
  }) => {
    const { Pressable, Text, TextInput, View } = require("react-native");
    const { useTranslation } = require("react-i18next");
    const { t } = useTranslation();
    return (
      <View>
        <TextInput
          accessibilityLabel={t("churches.search.unifiedLabel")}
          onChangeText={onChangeText}
          onSubmitEditing={onSearch}
          value={searchTerm}
        />
        <Text>{t("churches.search.usOnly")}</Text>
        <Pressable accessibilityLabel={t("churches.search.action")} accessibilityRole="button" onPress={onSearch} />
        {hasSearched ? (
          <Pressable
            accessibilityLabel={t(view === "map" ? "churches.results.showList" : "churches.results.showMap")}
            accessibilityRole="button"
            disabled={view === "list" && !canShowMap}
            onPress={() => onViewChange(view === "map" ? "list" : "map")}
          />
        ) : null}
        {errorMessage ? <Text accessibilityRole="alert">{errorMessage}</Text> : null}
      </View>
    );
  },
  ChurchResultsSheet: ({
    bottomInset,
    children,
    overlaysControls,
    summary,
    title,
  }: {
    bottomInset: number;
    children: React.ReactNode;
    overlaysControls?: boolean;
    summary: string;
    title: string;
  }) => {
    const { Text, View } = require("react-native");
    return (
      <View testID="church-results-sheet">
        <Text>{`bottom:${bottomInset}`}</Text>
        <Text>{title}</Text>
        <Text>{summary}</Text>
        <Text>{overlaysControls ? "detail overlay" : "standard results"}</Text>
        {children}
      </View>
    );
  },
  // The real list modal is used so its remove and complete actions are exercised end to end.
  SelectedChurchesModal: jest.requireActual("../components/SelectedChurchesModal").SelectedChurchesModal,
  useChurchReminderSetup: () => mockSetup,
}));

const church = {
  addressLine1: "203 E 10th St",
  addressLine2: null,
  city: "Austin",
  countryCode: "US",
  dioceseId: null,
  dioceseName: null,
  directoryVerificationStatus: "verified" as const,
  distanceMiles: 1.4,
  id: "church-1",
  latitude: 30.273,
  longitude: -97.739,
  name: "St. Mary Cathedral",
  postalCode: "78701",
  regionName: "Texas",
  scheduleStatus: "verified" as const,
  timezone: "America/Chicago",
};
const details = {
  ...church,
  isActive: true,
  liveStatus: { adorationInProgress: false, confessionInProgress: false, massInProgress: false },
  serviceTimes: [],
};
const location = {
  cities: [],
  dioceseStatus: "approximate_centroid",
  dioceses: [],
  latitude: 30.2672,
  longitude: -97.7431,
  postalCode: "78701",
  primaryCity: "Austin",
  regionCodes: ["TX"],
  timezone: "America/Chicago",
};
const emptyPage = { data: [], meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 } };
const churchPage = { data: [church], meta: { hasMore: false, limit: 20, nextOffset: null, offset: 0 } };

describe("ChurchesScreen", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await i18n.changeLanguage("en");
    mockSetup = {
      clearError: mockClearError,
      errorMessage: null,
      isLoadingSubscriptions: false,
      limitReached: false,
      pendingChurchIds: new Set(),
      selectedChurchIds: new Set(),
      selectedChurches: [],
      toggleSelectedChurch: mockToggleSelectedChurch,
    };
    mockResolvePostalCode.mockResolvedValue(location);
    mockSearchChurches.mockResolvedValue(emptyPage);
    mockGetChurchDetails.mockResolvedValue(details);
  });

  it("renders full-screen discovery without tabs, frame, or filters", async () => {
    await render(<ChurchesScreen />);
    expect(screen.getByTestId("church-discovery-page")).toBeTruthy();
    expect(screen.getByTestId("church-discovery-background")).toBeTruthy();
    expect(screen.getByLabelText("Church discovery globe")).toBeTruthy();
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.queryByLabelText("Open church filters")).toBeNull();
  });

  it("validates incomplete numeric ZIP input without making a request", async () => {
    await render(<ChurchesScreen />);
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "787");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid five-digit ZIP code.");
    expect(mockResolvePostalCode).not.toHaveBeenCalled();
  });

  it("replaces the globe with a full map only after a submitted ZIP search", async () => {
    mockSearchChurches.mockResolvedValue(churchPage);
    await render(<ChurchesScreen />);
    const input = screen.getByLabelText("Search by ZIP, church name, or address");
    await fireEvent.changeText(input, "78701");
    expect(screen.getByLabelText("Church discovery globe")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    expect(await screen.findByLabelText("Church results map")).toBeTruthy();
    expect(mockSearchChurches).toHaveBeenCalledWith({
      country: "US",
      limit: 20,
      offset: 0,
      postalCode: "78701",
      radiusMiles: 25,
    });
  });

  it("keeps query search on the globe, lists results, and can toggle to their map", async () => {
    mockSearchChurches.mockResolvedValue(churchPage);
    await render(<ChurchesScreen />);
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "203 E 10th St");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    await waitFor(() =>
      expect(mockSearchChurches).toHaveBeenCalledWith({ country: "US", limit: 20, offset: 0, q: "203 E 10th St" }),
    );
    expect(screen.getByLabelText("Church discovery globe")).toBeTruthy();
    expect(screen.getByText("St. Mary Cathedral")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Show church map" }));
    expect(screen.getByLabelText("Church results map")).toBeTruthy();
  });

  it("selects the same church from a map marker and retains its draft in the bottom action", async () => {
    mockSearchChurches.mockResolvedValue(churchPage);
    await render(<ChurchesScreen />);
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Map marker St. Mary Cathedral" }));
    expect(await screen.findByText("detail overlay")).toBeTruthy();
    await fireEvent.press(await screen.findByRole("button", { name: "Add church" }));
    expect(mockToggleSelectedChurch).toHaveBeenCalledWith(details);
  });

  const chosen = () => ({
    selectedChurchIds: new Set([church.id]),
    selectedChurches: [church],
  });

  it("shows a clear selected-churches button with the count and no Complete button", async () => {
    mockSetup = { ...mockSetup, ...chosen() };
    await render(<ChurchesScreen />);

    expect(screen.getByRole("button", { name: "My selected churches (1)" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Complete" })).toBeNull();
  });

  it("opens the list of selected churches and removes one from it", async () => {
    mockSetup = { ...mockSetup, ...chosen() };
    await render(<ChurchesScreen />);
    expect(screen.queryByTestId("selected-churches-sheet")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "My selected churches (1)" }));

    expect(screen.getByTestId("selected-churches-sheet")).toBeTruthy();
    expect(screen.getByText("St. Mary Cathedral")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Complete" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Remove church St. Mary Cathedral" }));
    expect(mockToggleSelectedChurch).toHaveBeenCalledWith(church);
  });

  it("shows an empty message when nothing is selected and closes the list", async () => {
    await render(<ChurchesScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "My selected churches (0)" }));
    expect(screen.getByText("You haven’t selected any churches yet.")).toBeTruthy();

    await fireEvent.press(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
    await waitFor(() => expect(screen.queryByTestId("selected-churches-sheet")).toBeNull());
  });

  it("disables removing a church while its request is saving and shows save errors in the list", async () => {
    mockSetup = {
      ...mockSetup,
      ...chosen(),
      errorMessage: "We couldn’t save that change. Please try again.",
      pendingChurchIds: new Set([church.id]),
    };
    await render(<ChurchesScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "My selected churches (1)" }));

    expect(
      screen.getByRole("button", { name: "Remove church St. Mary Cathedral" }).props.accessibilityState.disabled,
    ).toBe(true);
    expect(
      within(screen.getByTestId("selected-churches-sheet")).getByText(
        "We couldn’t save that change. Please try again.",
      ),
    ).toBeTruthy();
  });

  it("saves a church from its details with one tap on Add church, with no extra step", async () => {
    mockSearchChurches.mockResolvedValue(churchPage);
    await render(<ChurchesScreen />);
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Map marker St. Mary Cathedral" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Add church" }));

    expect(mockToggleSelectedChurch).toHaveBeenCalledWith(details);
    expect(screen.queryByRole("button", { name: "Complete" })).toBeNull();
  });

  it("renders discovery and its selected-churches button in Spanish", async () => {
    await i18n.changeLanguage("es");
    await render(<ChurchesScreen />);
    expect(screen.getByText("Encuentra una iglesia")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mis iglesias seleccionadas (0)" })).toBeTruthy();
  });

  it("explains the three-church limit next to Add church instead of behind the details sheet", async () => {
    mockSearchChurches.mockResolvedValue(churchPage);
    mockSetup = { ...mockSetup, errorMessage: "You can only follow 3 churches at a time. Remove one to add another." };
    await render(<ChurchesScreen />);
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Map marker St. Mary Cathedral" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Add church" }));

    expect(mockToggleSelectedChurch).toHaveBeenCalledWith(details);
    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent("You can only follow 3 churches at a time. Remove one to add another.");
  });

  it("offers a link to the selected churches when the limit is reached, so one can be removed", async () => {
    mockSearchChurches.mockResolvedValue(churchPage);
    mockSetup = {
      ...mockSetup,
      errorMessage: "You can only follow 3 churches at a time. Remove one to add another.",
      limitReached: true,
    };
    await render(<ChurchesScreen />);
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Map marker St. Mary Cathedral" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Add church" }));

    await fireEvent.press(screen.getByRole("button", { name: "Review my churches to remove one" }));
    expect(screen.getByTestId("selected-churches-sheet")).toBeTruthy();
  });

  /** Runs a ZIP search so the map and its pin are on screen. */
  async function searchZip(): Promise<void> {
    await fireEvent.changeText(screen.getByLabelText("Search by ZIP, church name, or address"), "78701");
    await fireEvent.press(screen.getByRole("button", { name: "Search churches" }));
    await screen.findByLabelText("Church results map");
  }

  it("drops an approximate pin on a searched ZIP", async () => {
    await render(<ChurchesScreen />);
    await searchZip();
    expect(screen.getByText("pin 30.267,-97.743")).toBeTruthy();
    expect(screen.getByText("Drag the pin to search another area.")).toBeTruthy();
  });

  it("searches around the pin after it is moved, sending only an approximate position", async () => {
    mockGetNearestPostalCode.mockResolvedValue({ postalCode: "77002" });
    await render(<ChurchesScreen />);
    await searchZip();
    await fireEvent.press(screen.getByRole("button", { name: "Drag pin" }));

    expect(mockGetNearestPostalCode).toHaveBeenCalledWith(29.763, -95.363);
    await waitFor(() =>
      expect(mockSearchChurches).toHaveBeenLastCalledWith(expect.objectContaining({ postalCode: "77002" })),
    );
    expect(screen.getByText("pin 29.763,-95.363")).toBeTruthy();
    expect(screen.getByDisplayValue("77002")).toBeTruthy();
  });

  it("does not search again when the pin stays in the same ZIP", async () => {
    mockGetNearestPostalCode.mockResolvedValue({ postalCode: "78701" });
    await render(<ChurchesScreen />);
    await searchZip();
    await fireEvent.press(screen.getByRole("button", { name: "Drag pin" }));
    expect(mockSearchChurches).toHaveBeenCalledTimes(1);
  });

  it("ignores an older pin lookup that finishes after a newer one", async () => {
    let finishOlder: (value: { postalCode: string }) => void = () => undefined;
    mockGetNearestPostalCode
      .mockReturnValueOnce(new Promise((resolve) => (finishOlder = resolve)))
      .mockResolvedValueOnce({ postalCode: "77002" });
    await render(<ChurchesScreen />);
    await searchZip();
    await fireEvent.press(screen.getByRole("button", { name: "Drag pin" }));
    await fireEvent.press(screen.getByRole("button", { name: "Drag pin" }));
    await waitFor(() => expect(screen.getByDisplayValue("77002")).toBeTruthy());

    await act(async () => finishOlder({ postalCode: "10001" }));

    expect(screen.getByDisplayValue("77002")).toBeTruthy();
    expect(mockSearchChurches).not.toHaveBeenCalledWith(expect.objectContaining({ postalCode: "10001" }));
  });

  it("uses the device location to place the pin and search nearby", async () => {
    mockGetLocation.mockResolvedValue({ latitude: 30.26721, longitude: -97.74312, status: "ok" });
    mockGetNearestPostalCode.mockResolvedValue({ postalCode: "78701" });
    await render(<ChurchesScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));

    expect(await screen.findByText("pin 30.267,-97.743")).toBeTruthy();
    expect(mockGetNearestPostalCode).toHaveBeenCalledWith(30.267, -97.743);
    expect(mockSearchChurches).toHaveBeenCalledWith(expect.objectContaining({ postalCode: "78701" }));
  });

  it("explains denied location access and an unsupported area", async () => {
    mockGetLocation.mockResolvedValueOnce({ status: "denied" });
    await render(<ChurchesScreen />);
    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));
    expect(await screen.findByText(/Location access is off/)).toBeTruthy();

    const { ChurchApiError } = jest.requireMock("../churches.api");
    mockGetLocation.mockResolvedValueOnce({ latitude: 0, longitude: 0, status: "ok" });
    mockGetNearestPostalCode.mockRejectedValue(new ChurchApiError("none", 404));
    await fireEvent.press(screen.getByRole("button", { name: "Use my location" }));
    expect(await screen.findByText(/couldn’t find a supported area/)).toBeTruthy();
  });
});
