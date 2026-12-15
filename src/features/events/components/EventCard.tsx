import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { eventLocale, formatEventDate, formatPlace, formatPrice } from "../events.format";
import type { CommunityEvent } from "../events.types";

export function EventCard({ event, onPress }: { event: CommunityEvent; onPress: () => void }) {
  const styles = useThemedStyles(styleSheet);
  const { i18n, t } = useTranslation();
  const locale = eventLocale(i18n.resolvedLanguage);
  const when = formatEventDate(event.nextStartsAt, event.timezone, locale);
  const price = formatPrice(event.priceCents, locale, t("events.free"));
  const place = formatPlace(event, t("events.types.online"));
  const badge =
    event.eventStatus === "cancelled"
      ? t("events.cancelled")
      : event.status && event.status !== "active"
        ? t(`events.status.${event.status}`)
        : event.hasEnded
          ? t("events.ended")
          : event.eventStatus === "in_progress"
            ? t("events.inProgress")
            : null;
  const distance =
    typeof event.distanceMiles === "number"
      ? t("events.milesAway", { count: Math.max(1, Math.round(event.distanceMiles)) })
      : null;

  return (
    <Pressable
      accessibilityLabel={[event.title, when, place, price, badge].filter(Boolean).join(", ")}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.card}
      testID="event-card"
    >
      <View style={styles.header}>
        <Text numberOfLines={2} style={styles.title}>
          {event.title}
        </Text>
        {badge ? <Text style={styles.badge}>{badge}</Text> : null}
      </View>
      <Text style={styles.when}>{when}</Text>
      <Text numberOfLines={1} style={styles.copy}>
        {place}
      </Text>
      <Text numberOfLines={1} style={styles.copy}>
        {[price, distance, event.hostName ? t("events.hostedBy", { name: event.hostName }) : null]
          .filter(Boolean)
          .join(" · ")}
      </Text>
    </Pressable>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  badge: { ...theme.typography.labelSmall, color: theme.colors.text.warning },
  card: {
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.border.default,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    gap: theme.spacing[1],
    minHeight: theme.sizes.touchTarget,
    padding: theme.spacing[3],
  },
  copy: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  header: { alignItems: "flex-start", flexDirection: "row", gap: theme.spacing[2], justifyContent: "space-between" },
  title: { ...theme.typography.bodyMedium, color: theme.colors.text.primary, flex: 1, fontWeight: "700" },
  when: { ...theme.typography.bodySmall, color: theme.colors.accent.amberLight, fontWeight: "700" },
}));
