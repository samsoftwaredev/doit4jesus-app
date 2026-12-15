import { useFocusEffect, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { EventCard } from "../components/EventCard";
import { EventScreen } from "../components/EventScreen";
import { getMyEvents } from "../events.api";
import type { CommunityEvent } from "../events.types";

/** The host's submissions with their review status; each opens its detail to edit or delete. */
export function MyEventsScreen() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const router = useRouter();
  const [events, setEvents] = useState<CommunityEvent[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setEvents(await getMyEvents());
      setFailed(false);
    } catch (error) {
      logDevelopmentError("loading my events", error);
      setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <EventScreen title={t("events.mine")}>
      <Button onPress={() => router.push("/events/new" as Href)}>{t("events.create")}</Button>
      {failed ? (
        <>
          <Text accessibilityRole="alert" style={styles.copy}>
            {t("events.loadError")}
          </Text>
          <Button onPress={() => void load()} variant="outline">
            {t("common.retry")}
          </Button>
        </>
      ) : null}
      {events?.length === 0 ? <Text style={styles.copy}>{t("events.emptyMine")}</Text> : null}
      {events?.map((event) => (
        <View key={event.id} style={styles.item}>
          <EventCard event={event} onPress={() => router.push(`/events/${event.id}` as Href)} />
          {event.removalReason ? (
            <Text style={styles.copy}>{t("events.detail.reason", { reason: event.removalReason })}</Text>
          ) : null}
        </View>
      ))}
    </EventScreen>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  copy: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  item: { gap: theme.spacing[1] },
}));
