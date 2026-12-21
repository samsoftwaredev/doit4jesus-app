import { useBackNavigation } from "@/components/navigation/useBackNavigation";
import Feather from "@expo/vector-icons/Feather";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, SectionList, Text, View, type LayoutChangeEvent } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { PageHeader } from "@/components";
import { Button, Skeleton } from "@/components/ui";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

import { getUpcomingChurchServices } from "../churches.api";
import { addDaysToDateKey } from "../churches.dates";
import {
  WEEK_DAYS_AHEAD,
  WEEK_DAYS_BACK,
  getLocalDateKey,
  getWeekWindowStart,
  groupServicesByDay,
  hasServiceEnded,
  type ServiceDaySection,
} from "../churches.services-week";
import type { ChurchServiceType, UpcomingChurchService } from "../churches.types";

type ServiceFilter = ChurchServiceType | "all";

const FILTERS: ServiceFilter[] = ["all", "mass", "confession", "adoration"];
const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const WINDOW_DAYS = WEEK_DAYS_BACK + WEEK_DAYS_AHEAD + 1;
/** If some rows above Today never report a size, scroll with an estimate after this long. */
const SCROLL_FALLBACK_MS = 1500;
/** Rows rendered below Today's header on first layout. */
const ROWS_AFTER_TODAY = 10;

export type ChurchServicesScreenProps = {
  now?: Date;
};

/** Loads every page of the week window so a busy week is never silently cut off. */
async function loadWeekServices(now: Date): Promise<UpcomingChurchService[]> {
  const from = getWeekWindowStart(now);
  const all: UpcomingChurchService[] = [];
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await getUpcomingChurchServices({ days: WINDOW_DAYS, from, limit: PAGE_SIZE, offset });
    all.push(...response.data);
    if (!response.meta.hasMore || response.meta.nextOffset === null) break;
    offset = response.meta.nextOffset;
  }
  return all;
}

/** Full-screen, day-by-day list of subscribed-church services from yesterday through a week ahead. */
export function ChurchServicesScreen({ now }: ChurchServicesScreenProps) {
  const styles = useThemedStyles(styleSheet);
  const router = useRouter();
  const goBack = useBackNavigation("/home");
  const insets = useSafeAreaInsets();
  const { i18n, t } = useTranslation();
  const locale = i18n.resolvedLanguage === "es" ? "es-MX" : "en-US";
  const listRef = useRef<SectionList<UpcomingChurchService, ServiceDaySection>>(null);
  const didScrollToToday = useRef(false);
  const userHasScrolled = useRef(false);
  const layoutHeights = useRef(new Map<string, number>());
  const [services, setServices] = useState<UpcomingChurchService[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ServiceFilter>("all");
  const [currentNow, setCurrentNow] = useState(() => now ?? new Date());

  const load = useCallback(async () => {
    const referenceNow = now ?? new Date();
    setHasError(false);
    setCurrentNow(referenceNow);
    try {
      setServices(await loadWeekServices(referenceNow));
    } catch (error) {
      logDevelopmentError("loading the weekly church services", error);
      setHasError(true);
    }
  }, [now]);

  useEffect(() => {
    void load();
  }, [load]);

  const sections = useMemo(
    () => (services ? groupServicesByDay(services, currentNow, filter) : []),
    [services, currentNow, filter],
  );
  const todayKey = getLocalDateKey(currentNow);
  const todayIndex = sections.findIndex((section) => section.dateKey === todayKey);

  // Today's header is the flat index after every earlier section's header, rows, and footer.
  const todayHeaderIndex = sections
    .slice(0, Math.max(todayIndex, 0))
    .reduce((count, section) => count + section.data.length + 2, 0);
  const todayIndexRef = useRef(todayIndex);
  todayIndexRef.current = todayIndex;

  // Everything above Today's header that takes up space, so its measured heights add up to Today's offset.
  const rowsAboveToday = useMemo(
    () =>
      sections
        .slice(0, Math.max(todayIndex, 0))
        .flatMap((section) => [
          `h:${section.dateKey}`,
          ...section.data.map((service) => `r:${service.id}`),
          ...(section.data.length === 0 ? [`f:${section.dateKey}`] : []),
        ]),
    [sections, todayIndex],
  );
  const rowsAboveTodayRef = useRef(rowsAboveToday);
  rowsAboveTodayRef.current = rowsAboveToday;

  /**
   * Scrolls so Today's header sits at the top, with yesterday just above it, by adding up the measured heights of
   * everything above it. This avoids `scrollToLocation`, which does not scroll on web and fails for unmeasured rows.
   * Without `force` it waits until every row above Today has reported its size.
   */
  const scrollToToday = useCallback((force = false) => {
    if (didScrollToToday.current || userHasScrolled.current || todayIndexRef.current < 0) return;

    const expected = rowsAboveTodayRef.current;
    const measured = expected.flatMap((key) => layoutHeights.current.get(key) ?? []);
    if (!force && measured.length < expected.length) return;
    if (expected.length > 0 && measured.length === 0) return;

    const measuredTotal = measured.reduce((total, height) => total + height, 0);
    const missing = expected.length - measured.length;
    const offset = measuredTotal + (missing > 0 ? (measuredTotal / measured.length) * missing : 0);
    didScrollToToday.current = true;
    if (offset > 0) listRef.current?.getScrollResponder()?.scrollTo({ animated: false, y: offset });
  }, []);

  /** Remembers how tall a header, row, or footer turned out to be, and scrolls once all of them are known. */
  const recordLayout = useCallback(
    (key: string) => (event: LayoutChangeEvent) => {
      layoutHeights.current.set(key, event.nativeEvent.layout.height);
      scrollToToday();
    },
    [scrollToToday],
  );

  /** Once the user takes over scrolling, Today is no longer forced on them. */
  const handleScrollBeginDrag = useCallback(() => {
    userHasScrolled.current = true;
  }, []);

  const isListShown = services !== null && services.length > 0;
  useEffect(
    /** Fallback: if a row above Today never reports a size, scroll using an estimate instead of staying at the top. */
    function scrollWithEstimateIfNeeded() {
      if (!isListShown) return;
      const timer = setTimeout(() => {
        scrollToToday(true);
        if (!didScrollToToday.current && !userHasScrolled.current) {
          logDevelopmentError(
            "scrolling to Today in the church services list",
            new Error("No row above Today reported a size"),
          );
        }
      }, SCROLL_FALLBACK_MS);
      return () => clearTimeout(timer);
    },
    [isListShown, scrollToToday],
  );

  function formatDayTitle(dateKey: string): string {
    if (dateKey === todayKey) return t("churches.servicesPage.today");
    if (dateKey === addDaysToDateKey(todayKey, 1)) return t("churches.servicesPage.tomorrow");
    if (dateKey === addDaysToDateKey(todayKey, -1)) return t("churches.servicesPage.yesterday");
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC", weekday: "long" }).format(
      new Date(`${dateKey}T00:00:00Z`),
    );
  }

  function formatTimeRange(service: UpcomingChurchService): string {
    const format = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: service.timezone });
    const start = format.format(new Date(service.startsAt));
    return service.endsAt ? `${start} – ${format.format(new Date(service.endsAt))}` : start;
  }

  async function onRefresh(): Promise<void> {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const hasAnyService = (services?.length ?? 0) > 0;

  return (
    <SafeAreaView edges={["bottom"]} style={styles.safeArea}>
      <View style={[styles.headerSurface, { paddingTop: insets.top }]}>
        <PageHeader
          backAccessibilityLabel={t("common.back")}
          description={t("churches.servicesPage.description")}
          onBack={goBack}
          title={t("churches.servicesPage.title")}
          variant="compact"
        />
        <View accessibilityRole="tablist" style={styles.filters}>
          {FILTERS.map((option) => {
            const selected = option === filter;
            return (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                key={option}
                onPress={() => setFilter(option)}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {option === "all" ? t("churches.servicesPage.filterAll") : t(`churches.servicesPage.short.${option}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {hasError ? (
        <View style={styles.centered}>
          <Text accessibilityRole="alert" style={styles.muted}>
            {t("churches.servicesPage.error")}
          </Text>
          <Button onPress={() => void load()} variant="outline">
            {t("common.retry")}
          </Button>
        </View>
      ) : services === null ? (
        <View accessibilityLabel={t("churches.search.searching")} accessible style={styles.skeletonList}>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <View key={index} style={styles.row}>
              <Skeleton height={20} radius={10} width={20} />
              <View style={styles.rowCopy}>
                <Skeleton height={16} width="40%" />
                <Skeleton height={14} width="30%" />
                <Skeleton height={12} width="60%" />
              </View>
            </View>
          ))}
        </View>
      ) : !hasAnyService ? (
        <View style={styles.centered}>
          <Text style={styles.empty}>{t("churches.servicesPage.empty")}</Text>
          <Button onPress={() => router.push("/churches" as never)} variant="outline">
            {t("churches.search.title")}
          </Button>
        </View>
      ) : (
        <SectionList
          contentContainerStyle={styles.listContent}
          initialNumToRender={todayHeaderIndex + 1 + ROWS_AFTER_TODAY}
          onScrollBeginDrag={handleScrollBeginDrag}
          ref={listRef}
          refreshControl={<RefreshControl onRefresh={() => void onRefresh()} refreshing={refreshing} />}
          renderItem={({ item }) => {
            const ended = hasServiceEnded(item, currentNow);
            return (
              <View
                accessibilityLabel={`${t(`churches.servicesPage.short.${item.serviceType}`)}, ${formatTimeRange(item)}, ${item.churchName}`}
                accessible
                onLayout={recordLayout(`r:${item.id}`)}
                style={[styles.row, ended && styles.rowEnded]}
              >
                <Feather
                  accessible={false}
                  color={theme.colors.accent.amberLight}
                  name={
                    item.serviceType === "confession"
                      ? "message-circle"
                      : item.serviceType === "adoration"
                        ? "sun"
                        : "calendar"
                  }
                  size={20}
                />
                <View style={styles.rowCopy}>
                  <Text style={styles.time}>{formatTimeRange(item)}</Text>
                  <Text style={styles.serviceName}>{t(`churches.servicesPage.short.${item.serviceType}`)}</Text>
                  <Text style={styles.muted}>{item.churchName}</Text>
                </View>
                {ended ? <Text style={styles.endedBadge}>{t("churches.servicesPage.ended")}</Text> : null}
              </View>
            );
          }}
          renderSectionFooter={({ section }) =>
            section.data.length === 0 ? (
              <Text onLayout={recordLayout(`f:${section.dateKey}`)} style={styles.noServices}>
                {t("churches.servicesPage.noServices")}
              </Text>
            ) : null
          }
          renderSectionHeader={({ section }) => (
            <View
              accessibilityRole="header"
              onLayout={recordLayout(`h:${section.dateKey}`)}
              style={styles.sectionHeader}
            >
              <Text style={[styles.sectionTitle, section.dateKey === todayKey && styles.sectionTitleToday]}>
                {formatDayTitle(section.dateKey)}
              </Text>
            </View>
          )}
          sections={sections}
          stickySectionHeadersEnabled
          testID="church-services-list"
        />
      )}
    </SafeAreaView>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  centered: {
    alignItems: "center",
    flex: 1,
    gap: theme.spacing[3],
    justifyContent: "center",
    padding: theme.spacing[5],
  },
  chip: {
    borderColor: theme.colors.border.default,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    minHeight: theme.sizes.touchTarget,
    justifyContent: "center",
    paddingHorizontal: theme.spacing[3],
  },
  chipSelected: { backgroundColor: theme.colors.accent.amberLight, borderColor: theme.colors.accent.amberLight },
  chipText: { ...theme.typography.bodySmall, color: theme.colors.text.primary },
  chipTextSelected: { color: theme.colors.text.inverse, fontWeight: "700" },
  empty: { ...theme.typography.body, color: theme.colors.text.primary, textAlign: "center" },
  endedBadge: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing[2],
    paddingBottom: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
  },
  headerSurface: { backgroundColor: theme.colors.surface.primary },
  listContent: { paddingBottom: theme.spacing[6] },
  skeletonList: { paddingVertical: theme.spacing[2] },
  muted: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  noServices: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.secondary,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
  },
  row: {
    alignItems: "center",
    borderBottomColor: theme.colors.border.subtle,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
  },
  rowCopy: { flex: 1, gap: theme.spacing[1], minWidth: 0 },
  rowEnded: { opacity: 0.5 },
  safeArea: { backgroundColor: theme.colors.background.secondary, flex: 1 },
  sectionHeader: {
    backgroundColor: theme.colors.background.secondary,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
  },
  sectionTitle: { ...theme.typography.body, color: theme.colors.text.secondary, fontWeight: "700" },
  sectionTitleToday: { color: theme.colors.accent.amberLight },
  serviceName: { ...theme.typography.bodySmall, color: theme.colors.text.primary },
  time: { ...theme.typography.body, color: theme.colors.text.primary, fontWeight: "700" },
}));
