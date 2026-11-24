import { useFocusEffect, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { AppState, Pressable, ScrollView, Text, View } from "react-native";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useTranslation } from "react-i18next";

import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { getUpcomingChurchServices } from "../../churches.api";
import { addDaysToDateKey, getDateKey } from "../../churches.dates";
import { getLocalDateKey } from "../../churches.services-week";
import { TODAY_STRIP_DAYS, buildTodayStripCards, type TodayStripCard } from "../../churches.today-strip";

export type ChurchTodayStripProps = {
  now?: Date;
};

const CARD_GAP = 8;
const PEEK = 24;

/** Slim, sideways-scrolling strip of the next Mass and Adoration times at the user's churches. Hidden when empty. */
export function ChurchTodayStrip({ now }: ChurchTodayStripProps) {
  const styles = useThemedStyles(styleSheet);
  const router = useRouter();
  const { i18n, t } = useTranslation();
  const locale = i18n.resolvedLanguage === "es" ? "es-MX" : "en-US";
  const [cards, setCards] = useState<TodayStripCard[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [currentNow, setCurrentNow] = useState(() => now ?? new Date());
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(0);

  const load = useCallback(async () => {
    const referenceNow = now ?? new Date();
    setCurrentNow(referenceNow);
    try {
      const response = await getUpcomingChurchServices({ days: TODAY_STRIP_DAYS, limit: 100, offset: 0 });
      const built = buildTodayStripCards(response.data, referenceNow);
      setCards(built.cards);
      setHasMore(built.hasMore || response.meta.hasMore);
    } catch (error) {
      // Home already reports church loading problems in its own card; the strip simply stays hidden.
      logDevelopmentError("loading the Home church strip", error);
      setCards([]);
      setHasMore(false);
    }
  }, [now]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") void load();
      });
      return () => subscription.remove();
    }, [load]),
  );

  const cardWidth = width > 0 ? Math.max(width - PEEK, 200) : 0;
  const pageCount = cards.length + (hasMore ? 1 : 0);

  const formatDate = useMemo(() => {
    return (card: TodayStripCard): string => {
      const first = card.services[0]!;
      const key = getDateKey(new Date(card.startsAt), first.timezone);
      const todayKey = getLocalDateKey(currentNow);
      if (key === todayKey) return t("churches.strip.today");
      if (key === addDaysToDateKey(todayKey, 1)) return t("churches.strip.tomorrow");
      return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
        weekday: "short",
      }).format(new Date(`${key}T00:00:00Z`));
    };
  }, [currentNow, locale, t]);

  if (cards.length === 0) return null;

  function onLayout(event: LayoutChangeEvent): void {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0) setWidth(next);
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>): void {
    if (cardWidth <= 0) return;
    const page = Math.round(event.nativeEvent.contentOffset.x / (cardWidth + CARD_GAP));
    setSelected(Math.min(Math.max(page, 0), pageCount - 1));
  }

  function formatTime(card: TodayStripCard): string {
    return new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone: card.services[0]!.timezone,
    }).format(new Date(card.startsAt));
  }

  function openServices(): void {
    router.push("/churches/services" as Href);
  }

  return (
    <View onLayout={onLayout} style={styles.container} testID="church-today-strip">
      <ScrollView
        accessibilityLabel={t("churches.strip.label")}
        decelerationRate="fast"
        horizontal
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth > 0 ? cardWidth + CARD_GAP : undefined}
      >
        {cards.map((card) => (
          <View
            accessible
            accessibilityLabel={`${formatDate(card)}, ${formatTime(card)}, ${card.services
              .map((service) => `${t(`churches.servicesPage.short.${service.serviceType}`)} ${service.churchName}`)
              .join(", ")}`}
            key={card.startsAt}
            style={[styles.card, cardWidth > 0 && { width: cardWidth }]}
            testID="church-today-strip-card"
          >
            <View style={styles.dateColumn}>
              <Text style={styles.date}>{formatDate(card)}</Text>
              <Text style={styles.time}>{formatTime(card)}</Text>
            </View>
            <View style={styles.events}>
              {card.services.map((service) => (
                <View key={service.id} style={styles.event}>
                  <Text numberOfLines={1} style={styles.eventType}>
                    {t(`churches.servicesPage.short.${service.serviceType}`)}
                  </Text>
                  <Text numberOfLines={1} style={styles.church}>
                    {service.churchName}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ))}
        {hasMore ? (
          <Pressable
            accessibilityRole="link"
            onPress={openServices}
            style={[styles.card, styles.moreCard, cardWidth > 0 && { width: cardWidth }]}
          >
            <Text style={styles.moreText}>{t("churches.home.loadMore")}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      {pageCount > 1 ? (
        <View accessible={false} style={styles.dots}>
          {Array.from({ length: pageCount }, (_, index) => (
            <View key={index} style={[styles.dot, index === selected && styles.dotSelected]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  card: {
    alignItems: "center",
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.border.default,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    flexDirection: "row",
    gap: theme.spacing[3],
    marginRight: CARD_GAP,
    minHeight: 56,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
  },
  church: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  container: { gap: theme.spacing[2], minWidth: 0, width: "100%" },
  date: { ...theme.typography.bodySmall, color: theme.colors.accent.amberLight, fontWeight: "700" },
  dateColumn: { minWidth: 72 },
  dot: { backgroundColor: theme.colors.border.default, borderRadius: 3, height: 6, width: 6 },
  dotSelected: { backgroundColor: theme.colors.accent.amberLight },
  dots: { flexDirection: "row", gap: theme.spacing[1], justifyContent: "center" },
  event: { flex: 1, gap: 2, minWidth: 0 },
  eventType: { ...theme.typography.bodySmall, color: theme.colors.text.primary, fontWeight: "700" },
  events: { alignItems: "flex-start", flex: 1, flexDirection: "row", gap: theme.spacing[3], minWidth: 0 },
  moreCard: { justifyContent: "center" },
  moreText: {
    ...theme.typography.body,
    color: theme.colors.accent.amberLight,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  time: { ...theme.typography.body, color: theme.colors.text.primary, fontWeight: "700" },
}));
