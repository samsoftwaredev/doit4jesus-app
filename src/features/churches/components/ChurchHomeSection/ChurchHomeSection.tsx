import Feather from "@expo/vector-icons/Feather";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useCallback, useState } from "react";
import { AppState, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button, Card, Skeleton } from "@/components/ui";
import { cardChrome } from "@/components/ui/Card/cardChrome";
import { useResponsiveLayout } from "@/hooks";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

import { getDateKey, getNextDateKey } from "../../churches.dates";
import { getChurchSubscriptions, getUpcomingChurchServices } from "../../churches.api";
import type { ChurchSubscription, UpcomingChurchService } from "../../churches.types";

const EUCHARIST_BACKGROUND =
  require("../../../../../assets/images/churches/eucharist-invitation-oil-painting.jpg") as number;

export type ChurchHomeSectionProps = {
  now?: Date;
};

/** Produces localized Today, Tomorrow, or dated occurrence copy in the church's timezone. */
function formatOccurrence(
  occurrence: UpcomingChurchService,
  now: Date,
  locale: string,
  translate: (key: string, options?: Record<string, unknown>) => string,
): string {
  const startsAt = new Date(occurrence.startsAt);
  const service = translate(`churches.services.${occurrence.serviceType}`);
  const time = new Intl.DateTimeFormat(locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: occurrence.timezone,
  }).format(startsAt);
  const occurrenceKey = getDateKey(startsAt, occurrence.timezone);
  const todayKey = getDateKey(now, occurrence.timezone);
  const tomorrowKey = getNextDateKey(todayKey);
  if (occurrenceKey === todayKey) return translate("churches.home.occurrenceToday", { service, time });
  if (occurrenceKey === tomorrowKey) return translate("churches.home.occurrenceTomorrow", { service, time });
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: occurrence.timezone,
  }).format(startsAt);
  return translate("churches.home.occurrenceDate", { date, service, time });
}

/** Loads Home church reminders and renders either the Eucharistic invitation or upcoming-service management. */
export function ChurchHomeSection({ now }: ChurchHomeSectionProps) {
  const styles = useThemedStyles(styleSheet);
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const { isNarrowPhone } = useResponsiveLayout();
  const [subscriptions, setSubscriptions] = useState<ChurchSubscription[] | null>(null);
  const [upcoming, setUpcoming] = useState<UpcomingChurchService[]>([]);
  const [hasMoreServices, setHasMoreServices] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [currentNow, setCurrentNow] = useState(() => now ?? new Date());
  const locale = i18n.resolvedLanguage === "es" ? "es-MX" : "en-US";

  /** Refreshes subscriptions first so the invitation never depends on an unnecessary occurrence request. */
  const loadChurchHome = useCallback(async () => {
    setHasError(false);
    const referenceNow = now ?? new Date();
    setCurrentNow(referenceNow);
    try {
      const nextSubscriptions = await getChurchSubscriptions();
      setSubscriptions(nextSubscriptions);
      if (nextSubscriptions.length === 0) {
        setUpcoming([]);
        return;
      }
      const services = await getUpcomingChurchServices({ days: 14, limit: 50, offset: 0 });
      const sorted = [...services.data]
        .filter((service) => new Date(service.startsAt).getTime() >= referenceNow.getTime())
        .sort((left, right) => Date.parse(left.startsAt) - Date.parse(right.startsAt));
      setHasMoreServices(sorted.length > 3 || services.meta.hasMore);
      setUpcoming(sorted.slice(0, 3));
    } catch (error) {
      logDevelopmentError("loading church reminders on Home", error);
      setHasError(true);
      setSubscriptions(null);
    }
  }, [now]);

  useFocusEffect(
    useCallback(() => {
      void loadChurchHome();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void loadChurchHome();
      });
      return () => subscription.remove();
    }, [loadChurchHome]),
  );

  /** Opens full-screen church discovery. */
  function openChurchDiscovery(): void {
    router.push("/churches" as Href);
  }

  /** Opens the day-by-day list of services for the week. */
  function openWeekServices(): void {
    router.push("/churches/services" as Href);
  }

  if (hasError) {
    return (
      <Card icon="calendar" title={t("churches.home.manageTitle")}>
        <View style={styles.stack}>
          <Text accessibilityRole="alert" style={styles.muted}>
            {t("churches.home.error")}
          </Text>
          <Button onPress={() => void loadChurchHome()} variant="outline">
            {t("common.retry")}
          </Button>
        </View>
      </Card>
    );
  }

  if (subscriptions === null) {
    return (
      <Card icon="calendar" title={t("churches.home.upcomingTitle")}>
        <View accessibilityLabel={t("churches.search.searching")} accessible style={styles.stack}>
          {[0, 1, 2].map((index) => (
            <View key={index} style={styles.row}>
              <Skeleton height={20} radius={10} width={20} />
              <View style={styles.rowCopy}>
                <Skeleton height={16} width="70%" />
                <Skeleton height={12} width="45%" />
              </View>
            </View>
          ))}
        </View>
      </Card>
    );
  }

  if (subscriptions.length === 0) {
    const benefits = ["mass", "confession", "adoration", "reminders"] as const;
    return (
      <View style={styles.invitationFrame}>
        <Image
          accessible={false}
          contentFit="cover"
          contentPosition="right center"
          pointerEvents="none"
          source={EUCHARIST_BACKGROUND}
          style={styles.invitationBackground}
          testID="church-invitation-background"
        />
        <View accessible={false} pointerEvents="none" style={styles.invitationOverlay} />
        <Card
          footer={
            <Button fullWidth onPress={openChurchDiscovery}>
              {t("churches.invitation.action")}
            </Button>
          }
          header={
            <View style={styles.invitationHeaderCopy} testID="church-invitation-header">
              <Text
                accessibilityRole="header"
                style={[styles.invitationTitle, isNarrowPhone && styles.invitationTitleCompact]}
              >
                {t("churches.invitation.title")}
              </Text>
              <Text style={[styles.invitationSubtitle, isNarrowPhone && styles.invitationSubtitleCompact]}>
                {t("churches.invitation.subtitle")}
              </Text>
            </View>
          }
          headerStyle={[styles.invitationHeader, isNarrowPhone && styles.invitationHeaderCompact]}
          style={styles.invitationCard}
        >
          <View style={styles.stack}>
            <Text style={styles.invitationDescription}>{t("churches.invitation.description")}</Text>
            {benefits.map((benefit) => (
              <View key={benefit} style={styles.benefit}>
                <Feather accessible={false} color={theme.colors.accent.amberLight} name="check-circle" size={18} />
                <Text style={styles.benefitText}>{t(`churches.invitation.${benefit}`)}</Text>
              </View>
            ))}
          </View>
        </Card>
      </View>
    );
  }

  const hasPendingSchedule = subscriptions.some((subscription) => !subscription.scheduleReady);
  return (
    <View style={styles.cards}>
      <View style={styles.upcomingFrame}>
        <Image
          accessible={false}
          contentFit="cover"
          contentPosition="right center"
          pointerEvents="none"
          source={EUCHARIST_BACKGROUND}
          style={styles.upcomingBackground}
          testID="church-upcoming-background"
        />
        <View accessible={false} pointerEvents="none" style={styles.upcomingOverlay} />
        <Card
          footer={
            <Button
              fullWidth
              leftIcon={<Feather accessible={false} color={theme.colors.text.white} name="search" size={18} />}
              onPress={openChurchDiscovery}
              textStyle={styles.footerOutlineText}
              variant="outline"
            >
              {t("churches.search.title")}
            </Button>
          }
          icon="calendar"
          style={styles.upcomingCard}
          title={t("churches.home.upcomingTitle")}
          titleStyle={styles.upcomingTitle}
        >
          <View style={styles.stack}>
            {upcoming.map((occurrence) => (
              <View
                accessibilityLabel={formatOccurrence(occurrence, currentNow, locale, t)}
                key={occurrence.id}
                style={styles.row}
              >
                <Feather accessible={false} color={theme.colors.accent.amberLight} name="calendar" size={20} />
                <View style={styles.rowCopy}>
                  <Text style={styles.upcomingOccurrence}>{formatOccurrence(occurrence, currentNow, locale, t)}</Text>
                  <Text style={styles.upcomingMuted}>{occurrence.churchName}</Text>
                </View>
              </View>
            ))}
            {hasMoreServices ? (
              <Pressable
                accessibilityRole="link"
                onPress={openWeekServices}
                style={({ pressed }) => [styles.loadMore, pressed && styles.loadMorePressed]}
              >
                <Text style={styles.loadMoreText}>{t("churches.home.loadMore")}</Text>
              </Pressable>
            ) : null}
            {upcoming.length === 0 ? (
              <View style={styles.stack}>
                <Text style={styles.upcomingOccurrence}>
                  {t(hasPendingSchedule ? "churches.home.pending" : "churches.home.empty")}
                </Text>
                {hasPendingSchedule ? (
                  <Text style={styles.upcomingMuted}>{t("churches.home.pendingDescription")}</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        </Card>
      </View>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  benefit: { alignItems: "center", flexDirection: "row", gap: theme.spacing[2], minWidth: 0 },
  benefitText: { ...theme.typography.body, color: theme.colors.text.white, flex: 1 },
  cards: { gap: theme.spacing[3] },
  footerOutlineText: { color: theme.colors.text.white },
  invitationBackground: { bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  invitationCard: { backgroundColor: "transparent", borderWidth: 0 },
  invitationDescription: { ...theme.typography.bodySmall, color: theme.colors.text.white },
  invitationFrame: { ...cardChrome(theme), overflow: "hidden", position: "relative" },
  invitationHeader: {
    borderBottomWidth: 0,
    margin: 0,
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[4],
  },
  invitationHeaderCompact: { paddingHorizontal: theme.spacing[3] },
  invitationHeaderCopy: { borderBottomWidth: 0, justifyContent: "center", minWidth: 0 },
  invitationOverlay: {
    backgroundColor: "rgba(4, 13, 21, 0.68)",
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  invitationSubtitle: {
    ...theme.typography.body,
    color: theme.colors.text.white,
    marginTop: theme.spacing[2],
  },
  invitationSubtitleCompact: { ...theme.typography.bodySmall, marginTop: theme.spacing[1] },
  invitationTitle: {
    ...theme.typography.heading1,
    color: theme.colors.text.white,
    fontFamily: theme.fontFamilies.devotional,
  },
  invitationTitleCompact: { fontSize: theme.fontSizes.xl, lineHeight: theme.lineHeights.xl },
  loadMore: {
    alignItems: "center",
    alignSelf: "center",
    justifyContent: "center",
    minHeight: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing[4],
  },
  loadMorePressed: { opacity: 0.6 },
  loadMoreText: {
    ...theme.typography.body,
    color: theme.colors.accent.amberLight,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  muted: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  occurrence: { ...theme.typography.body, color: theme.colors.text.primary, fontWeight: "700" },
  row: { alignItems: "center", flexDirection: "row", gap: theme.spacing[3], minWidth: 0 },
  rowCopy: { flex: 1, gap: theme.spacing[1], minWidth: 0 },
  stack: { gap: theme.spacing[3] },
  upcomingBackground: { bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  upcomingCard: { backgroundColor: "transparent", borderWidth: 0 },
  upcomingFrame: { ...cardChrome(theme), overflow: "hidden", position: "relative" },
  upcomingMuted: { ...theme.typography.bodySmall, color: theme.colors.text.white },
  upcomingOccurrence: { ...theme.typography.body, color: theme.colors.text.white, fontWeight: "700" },
  upcomingOverlay: {
    backgroundColor: "rgba(4, 13, 21, 0.72)",
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  upcomingTitle: { color: theme.colors.text.white },
}));
