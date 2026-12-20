import type { ComponentRef } from "react";
import Feather from "@expo/vector-icons/Feather";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import {
  ChurchApiError,
  getNearestPostalCode,
  resolvePostalCode,
  searchChurches,
} from "@/features/churches/churches.api";
import { ChurchDiscoveryGlobe } from "@/features/churches/components/ChurchDiscoveryGlobe";
import { ChurchMap } from "@/features/churches/components/ChurchMap";
import { ChurchSearchToolbar } from "@/features/churches/components/ChurchSearchToolbar";
import { approximateCoordinates } from "@/features/churches/churches.map";
import type { ChurchMapPoint, ChurchSummary } from "@/features/churches/churches.types";
import { getDeviceLocation } from "@/features/churches/device-location";
import { updateCurrentUserProfile } from "@/features/profile/profile.api";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

import { useOnboardingScroll } from "./onboarding-scroll";

export const MAX_ONBOARDING_CHURCHES = 3;
const RADIUS_MILES = 25;

export type ChurchLocationStepProps = {
  onToggle: (church: ChurchSummary) => void;
  selected: ChurchSummary[];
};

type Notice = "denied" | "unavailable" | "outOfArea" | "invalidZip" | "zipNotSupported" | "empty" | "error" | null;

const US_CENTER: ChurchMapPoint = { latitude: 39.8283, longitude: -98.5795 };
const PANEL_HEIGHT = 380;

/** Last onboarding step: find churches by device location, or by ZIP / church name, and pick at least one. */
export function ChurchLocationStep({ onToggle, selected }: ChurchLocationStepProps) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const { scrollToView } = useOnboardingScroll();
  const yourChurchesRef = useRef<ComponentRef<typeof View>>(null);
  const revealOnSelectRef = useRef(false);
  const previousSelectedCountRef = useRef(selected.length);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChurchSummary[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [userLocation, setUserLocation] = useState<ChurchMapPoint | null>(null);
  const [areaCenter, setAreaCenter] = useState<ChurchMapPoint | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  // Only the newest search may update the step, so a quickly re-dropped pin never shows an older area.
  const latestSearchRef = useRef(0);
  const searchedZipRef = useRef<string | null>(null);
  const selectedIds = new Set(selected.map((church) => church.id));
  const onToggleRef = useRef(onToggle);
  useEffect(() => {
    onToggleRef.current = onToggle;
  }, [onToggle]);

  // Everything the map can show: search results plus already-picked churches, de-duplicated.
  const mapChurches = useMemo(() => {
    const byId = new Map<string, ChurchSummary>();
    for (const church of [...selected, ...results]) byId.set(church.id, church);
    return [...byId.values()];
  }, [results, selected]);
  const markers = useMemo(
    () =>
      mapChurches.map((church) => ({
        address: [church.addressLine1, church.city, church.regionName].filter(Boolean).join(", "),
        id: church.id,
        latitude: church.latitude,
        longitude: church.longitude,
        name: church.name,
      })),
    [mapChurches],
  );
  const selectedKey = selected.map((church) => church.id).join(",");
  const selectedMapIds = useMemo(() => (selectedKey ? selectedKey.split(",") : []), [selectedKey]);
  const selectFromMap = useCallback(
    async (churchId: string) => {
      const church = mapChurches.find((item) => item.id === churchId);
      if (!church) return;
      revealOnSelectRef.current = true;
      onToggleRef.current(church);
    },
    [mapChurches],
  );
  useEffect(() => {
    const grew = selected.length > previousSelectedCountRef.current;
    previousSelectedCountRef.current = selected.length;
    if (!revealOnSelectRef.current) return;
    revealOnSelectRef.current = false;
    if (!grew) return;
    // Wait one frame so the "Your churches" section has rendered before measuring it.
    const frame = requestAnimationFrame(() => scrollToView(yourChurchesRef.current));
    return () => cancelAnimationFrame(frame);
  }, [scrollToView, selected.length]);
  const showMap = hasSearched || userLocation !== null;
  const mapCenter =
    userLocation ??
    areaCenter ??
    (results[0] ? { latitude: results[0].latitude, longitude: results[0].longitude } : US_CENTER);

  async function runSearch(term: string, pinRequestId?: number): Promise<void> {
    const value = term.trim();
    if (/^\d+$/.test(value) && !/^\d{5}$/.test(value)) {
      setNotice("invalidZip");
      return;
    }
    if (value.length < 2) return;
    const fromPin = pinRequestId !== undefined;
    const requestId = pinRequestId ?? ++latestSearchRef.current;
    setIsBusy(true);
    setNotice(null);
    if (!fromPin) setUserLocation(null);
    try {
      const isZip = /^\d{5}$/.test(value);
      // Resolving the ZIP first centers the map on the searched area, even when it has no churches.
      const area = isZip ? await resolvePostalCode(value) : null;
      const page = await searchChurches({
        country: "US",
        ...(isZip ? { postalCode: value, radiusMiles: RADIUS_MILES } : { q: value }),
        limit: 20,
      });
      if (requestId !== latestSearchRef.current) return;
      searchedZipRef.current = isZip ? value : null;
      // Remember the home ZIP for nearby events. Following churches never depends on this.
      if (isZip) {
        void updateCurrentUserProfile({ postalCode: value }).catch((error) =>
          logDevelopmentError("saving the ZIP code during onboarding", error),
        );
      }
      // A typed ZIP drops the pin on that area; the user can then drag it from there.
      if (area && !fromPin) setUserLocation(approximateCoordinates(area));
      setAreaCenter(area ? { latitude: area.latitude, longitude: area.longitude } : null);
      setResults(page.data);
      setHasSearched(true);
      if (page.data.length === 0) setNotice("empty");
    } catch (error) {
      if (requestId !== latestSearchRef.current) return;
      logDevelopmentError("searching churches during onboarding", error);
      setNotice(error instanceof ChurchApiError && error.status === 404 ? "zipNotSupported" : "error");
    } finally {
      if (requestId === latestSearchRef.current) setIsBusy(false);
    }
  }

  /** Places the pin and shows the churches around the closest supported ZIP. */
  async function moveUserPin(location: ChurchMapPoint): Promise<void> {
    const requestId = ++latestSearchRef.current;
    const position = approximateCoordinates(location);
    setUserLocation(position);
    setIsBusy(true);
    setNotice(null);
    try {
      const nearest = await getNearestPostalCode(position.latitude, position.longitude);
      if (requestId !== latestSearchRef.current) return;
      setQuery(nearest.postalCode);
      if (searchedZipRef.current === nearest.postalCode) {
        setIsBusy(false);
        return;
      }
      await runSearch(nearest.postalCode, requestId);
    } catch (error) {
      if (requestId !== latestSearchRef.current) return;
      logDevelopmentError("finding the nearest postal code during onboarding", error);
      setNotice(error instanceof ChurchApiError && error.status === 404 ? "outOfArea" : "unavailable");
      setIsBusy(false);
    }
  }

  async function findByLocation(): Promise<void> {
    const requestId = ++latestSearchRef.current;
    setIsBusy(true);
    setNotice(null);
    const location = await getDeviceLocation();
    if (requestId !== latestSearchRef.current) return;
    if (location.status !== "ok") {
      setIsBusy(false);
      setNotice(location.status);
      return;
    }
    await moveUserPin(location);
  }

  const locationNotice = notice === "denied" || notice === "unavailable" || notice === "outOfArea" ? notice : null;
  const searchNotice = notice && !locationNotice ? t(`onboarding.church.notice.${notice}`) : null;

  return (
    <View style={styles.stack}>
      <View style={styles.locationRow}>
        <Button
          disabled={isBusy}
          leftIcon={<Feather accessible={false} color={theme.colors.text.white} name="map-pin" size={16} />}
          onPress={() => void findByLocation()}
          size="sm"
        >
          {t("onboarding.church.useLocation")}
        </Button>
      </View>
      <Text style={[styles.helper, styles.centered]}>{t("onboarding.church.locationPrivacy")}</Text>
      {locationNotice ? (
        <Text accessibilityLiveRegion="polite" style={styles.notice}>
          {t(`onboarding.church.notice.${locationNotice}`)}
        </Text>
      ) : null}

      <View style={styles.panel} testID="onboarding-church-panel">
        <View pointerEvents={showMap ? "auto" : "none"} style={styles.panelBackground} testID="onboarding-church-map">
          {showMap ? (
            <ChurchMap
              center={mapCenter}
              dom={{ scrollEnabled: false, style: { height: PANEL_HEIGHT } }}
              markers={markers}
              onMoveUserLocation={moveUserPin}
              onSelectChurch={selectFromMap}
              selectedChurchIds={selectedMapIds}
              userLocation={userLocation}
              userLocationLabel={t("churches.pin.label")}
            />
          ) : (
            <ChurchDiscoveryGlobe />
          )}
        </View>
        <View pointerEvents="box-none" style={styles.panelToolbar}>
          <ChurchSearchToolbar
            canShowMap={false}
            errorMessage={searchNotice}
            hasSearched={false}
            isSearching={isBusy}
            onChangeText={(text) => {
              setQuery(text);
              setNotice(null);
            }}
            onSearch={() => void runSearch(query)}
            onViewChange={() => undefined}
            searchTerm={query}
            view="map"
          />
        </View>
      </View>

      {showMap ? <Text style={styles.helper}>{t("onboarding.church.mapHint")}</Text> : null}
      {userLocation ? <Text style={styles.helper}>{t("churches.pin.hint")}</Text> : null}

      {selected.length > 0 ? (
        <View collapsable={false} ref={yourChurchesRef} style={styles.stack}>
          <Text style={styles.label}>{t("onboarding.church.yourChurches")}</Text>
          {selected.map((church) => (
            <ChurchRow church={church} key={church.id} onToggle={onToggle} selected />
          ))}
        </View>
      ) : (
        <Text style={styles.helper}>{t("onboarding.church.pickOne")}</Text>
      )}

      {results
        .filter((church) => !selectedIds.has(church.id))
        .map((church) => (
          <ChurchRow church={church} key={church.id} onToggle={onToggle} selected={false} />
        ))}
    </View>
  );
}

function ChurchRow({
  church,
  onToggle,
  selected,
}: {
  church: ChurchSummary;
  onToggle: (church: ChurchSummary) => void;
  selected: boolean;
}) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const address = [church.addressLine1, church.city, church.regionName].filter(Boolean).join(", ");
  return (
    <Pressable
      accessibilityLabel={`${church.name}, ${address}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={() => onToggle(church)}
      style={({ pressed }) => [styles.row, selected && styles.rowSelected, pressed && styles.pressed]}
    >
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{church.name}</Text>
        <Text style={styles.helper}>{address}</Text>
        {church.distanceMiles !== null ? (
          <Text style={styles.helper}>
            {t("onboarding.church.distance", { miles: church.distanceMiles.toFixed(1) })}
          </Text>
        ) : null}
      </View>
      <Feather
        accessible={false}
        color={selected ? theme.rosary.colors.goldBright : theme.colors.icon.secondary}
        name={selected ? "check-circle" : "circle"}
        size={22}
      />
    </Pressable>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  centered: { textAlign: "center" },
  helper: { ...theme.typography.caption, color: theme.colors.text.muted },
  panel: {
    backgroundColor: theme.colors.background.secondary,
    borderColor: theme.colors.border.default,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    height: PANEL_HEIGHT,
    overflow: "hidden",
    position: "relative",
  },
  panelBackground: { bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  panelToolbar: { left: theme.spacing[2], position: "absolute", right: theme.spacing[2], top: theme.spacing[2] },
  label: { ...theme.typography.label, color: theme.colors.text.secondary },
  locationRow: { alignItems: "center" },
  notice: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  pressed: { opacity: 0.7 },
  row: {
    alignItems: "center",
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.border.default,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: theme.spacing[3],
    minHeight: theme.sizes.touchTarget,
    padding: theme.spacing[3],
  },
  rowCopy: { flex: 1, gap: 2, minWidth: 0 },
  rowSelected: { borderColor: theme.rosary.colors.goldBright },
  rowTitle: { ...theme.typography.body, color: theme.colors.text.primary, fontWeight: "700" },
  stack: { gap: theme.spacing[2] },
}));
