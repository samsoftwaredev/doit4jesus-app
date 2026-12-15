import { useState } from "react";
import { Modal, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { cancelEvent, getEventAttendees, setEventDateSkipped } from "../events.api";
import { formatDay } from "../events.format";
import type { EventAttendee, EventDetail } from "../events.types";
import { EventTextField } from "./EventFields";

type Props = {
  event: Extract<EventDetail, { redacted: false }>;
  locale: string;
  /** Reloads the event after a change. */
  onChanged: () => Promise<void>;
};

/** What only the host sees: who is coming, skipping dates and cancelling. */
export function HostTools({ event, locale, onChanged }: Props) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const [attendees, setAttendees] = useState<EventAttendee[] | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run(label: string, action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setFailed(false);
    try {
      await action();
    } catch (error) {
      logDevelopmentError(label, error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const changeDate = (date: string, skipped: boolean) =>
    run("changing an event date", async () => {
      await setEventDateSkipped(event.id, date, skipped);
      await onChanged();
    });

  // Cancelling tells attendees, so it is only offered once people could have seen the event.
  const cancellable = event.eventStatus !== "cancelled" && !event.hasEnded && event.status !== "rejected";
  const today = new Date().toISOString().slice(0, 10);
  const dates = [...new Set([...event.upcomingDates, ...event.skippedDates.filter((date) => date >= today)])].sort();

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>
        {t("events.detail.hostTools")}
      </Text>

      <Button
        disabled={busy}
        onPress={() => void run("loading attendees", async () => setAttendees(await getEventAttendees(event.id)))}
        size="sm"
        variant="outline"
      >
        {`${t("events.detail.showAttendees")} (${event.attendeeCount})`}
      </Button>
      {attendees?.length === 0 ? <Text style={styles.copy}>{t("events.detail.noAttendees")}</Text> : null}
      {attendees?.map((person) => (
        <Text key={person.userId} style={styles.copy}>
          {person.displayName ?? t("events.detail.someone")}
        </Text>
      ))}

      {cancellable && event.frequency !== "once" && dates.length ? (
        <View style={styles.group}>
          <Text style={styles.label}>{t("events.detail.upcomingDates")}</Text>
          {dates.map((date) => {
            const skipped = event.skippedDates.includes(date);
            const day = formatDay(date, locale);
            return (
              <View key={date} style={styles.row}>
                <Text style={[styles.copy, skipped && styles.skipped]}>{day}</Text>
                <Button
                  accessibilityLabel={t(skipped ? "events.detail.restoreLabel" : "events.detail.skipLabel", {
                    date: day,
                  })}
                  disabled={busy}
                  onPress={() => void changeDate(date, !skipped)}
                  size="sm"
                  variant="ghost"
                >
                  {t(skipped ? "events.detail.restore" : "events.detail.skip")}
                </Button>
              </View>
            );
          })}
        </View>
      ) : null}

      {failed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("events.detail.actionError")}
        </Text>
      ) : null}
      {cancellable ? (
        <Button disabled={busy} onPress={() => setConfirmCancel(true)} size="sm" variant="warning">
          {t("events.detail.cancelEvent")}
        </Button>
      ) : null}

      <Modal animationType="fade" onRequestClose={() => setConfirmCancel(false)} transparent visible={confirmCancel}>
        <View style={styles.backdrop}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t("events.detail.cancelTitle")}
            </Text>
            <Text style={styles.copy}>{t("events.detail.cancelCopy")}</Text>
            <EventTextField
              label={t("events.detail.cancelReason")}
              maxLength={1000}
              multiline
              onChangeText={setReason}
              value={reason}
            />
            <View style={styles.row}>
              <Button onPress={() => setConfirmCancel(false)} size="sm" variant="ghost">
                {t("events.detail.keep")}
              </Button>
              <Button
                disabled={busy}
                onPress={() => {
                  setConfirmCancel(false);
                  void run("cancelling an event", async () => {
                    await cancelEvent(event.id, reason);
                    await onChanged();
                  });
                }}
                size="sm"
                variant="warning"
              >
                {t("events.detail.cancelEvent")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  backdrop: {
    alignItems: "center",
    backgroundColor: theme.colors.background.overlay,
    flex: 1,
    justifyContent: "center",
    padding: theme.spacing[4],
  },
  card: {
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.border.default,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    gap: theme.spacing[2],
    padding: theme.spacing[3],
  },
  copy: { ...theme.typography.body, color: theme.colors.text.secondary },
  dialog: {
    backgroundColor: theme.colors.surface.tertiary,
    borderRadius: theme.radii.xl,
    gap: theme.spacing[3],
    maxWidth: 480,
    padding: theme.spacing[5],
    width: "100%",
  },
  error: { ...theme.typography.bodySmall, color: theme.colors.text.danger },
  group: { gap: theme.spacing[1] },
  heading: { ...theme.typography.heading3, color: theme.colors.text.primary },
  label: { ...theme.typography.label, color: theme.colors.text.secondary },
  row: { alignItems: "center", flexDirection: "row", gap: theme.spacing[2], justifyContent: "space-between" },
  skipped: { textDecorationLine: "line-through" },
}));
