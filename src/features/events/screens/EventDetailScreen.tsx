import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useCallback, useState } from "react";
import { Image, Linking, Modal, Platform, Share, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { APP_CONFIG } from "@/config/app-config";
import { ReportContentModal } from "@/features/community-safety/ReportContentModal";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { EventScreen } from "../components/EventScreen";
import { HostTools } from "../components/HostTools";
import { EventApiError, deleteEvent, getEvent, setEventAttendance } from "../events.api";
import { addToCalendar } from "../events.calendar";
import { directionsUrl, eventLocale, formatDay, formatEventDate, formatPrice } from "../events.format";
import type { EventDetail } from "../events.types";

export function EventDetailScreen() {
  const styles = useThemedStyles(styleSheet);
  const { i18n, t } = useTranslation();
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const locale = eventLocale(i18n.resolvedLanguage);
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [loadError, setLoadError] = useState<"notFound" | "failed" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [calendarNote, setCalendarNote] = useState<"added" | "denied" | null>(null);

  const load = useCallback(async () => {
    try {
      setEvent(await getEvent(eventId));
      setLoadError(null);
    } catch (error) {
      logDevelopmentError("loading an event", error);
      setEvent(null);
      setLoadError(error instanceof EventApiError && error.status === 404 ? "notFound" : "failed");
    }
  }, [eventId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function toggleAttendance(attending: boolean): Promise<void> {
    setBusy(true);
    setActionError(null);
    try {
      await setEventAttendance(eventId, attending);
      await load();
    } catch (error) {
      logDevelopmentError("changing an event RSVP", error);
      const reason = error instanceof EventApiError ? error.reason : null;
      setActionError(t(reason === "EVENT_FULL" ? "events.detail.full" : "events.detail.actionError"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(): Promise<void> {
    setConfirmDelete(false);
    setBusy(true);
    try {
      await deleteEvent(eventId);
      router.replace("/events/mine" as Href);
    } catch (error) {
      logDevelopmentError("deleting an event", error);
      setActionError(t("events.detail.actionError"));
      setBusy(false);
    }
  }

  async function open(url: string): Promise<void> {
    try {
      await Linking.openURL(url);
    } catch (error) {
      logDevelopmentError("opening an event link", error);
      setActionError(t("events.detail.actionError"));
    }
  }

  async function share(title: string): Promise<void> {
    const url = `${APP_CONFIG.inviteUrl}/events/${eventId}`;
    try {
      await Share.share({ message: `${t("events.detail.shareMessage", { title })}\n${url}` });
    } catch (error) {
      // Desktop browsers have no share sheet, so hand over the link instead.
      if (Platform.OS === "web" && globalThis.navigator?.clipboard) {
        await globalThis.navigator.clipboard.writeText(url);
        setLinkCopied(true);
      } else {
        logDevelopmentError("sharing an event", error);
      }
    }
  }

  async function saveToCalendar(shown: Extract<EventDetail, { redacted: false }>): Promise<void> {
    const start = new Date(shown.nextStartsAt);
    setActionError(null);
    try {
      const result = await addToCalendar({
        end: new Date(start.getTime() + (shown.durationMinutes ?? 60) * 60_000),
        location: shown.location
          ? [shown.location.name, shown.location.addressLine1, shown.location.city].join(", ")
          : null,
        notes: [shown.description, `${APP_CONFIG.inviteUrl}/events/${shown.id}`].join("\n\n"),
        start,
        title: shown.title,
      });
      setCalendarNote(result === "cancelled" ? null : result);
    } catch (error) {
      logDevelopmentError("adding an event to the calendar", error);
      setActionError(t("events.detail.actionError"));
    }
  }

  if (!event) {
    return (
      <EventScreen title={t("events.detail.title")}>
        {loadError ? (
          <Text accessibilityRole="alert" style={styles.copy}>
            {t(loadError === "notFound" ? "events.detail.notFound" : "events.loadError")}
          </Text>
        ) : null}
        {loadError === "failed" ? (
          <Button onPress={() => void load()} variant="outline">
            {t("common.retry")}
          </Button>
        ) : null}
      </EventScreen>
    );
  }

  const reason = event.unavailableReason;
  const shownReason = reason === "cancelled" && !event.redacted ? event.cancelReason : event.removalReason;
  const banner = reason ? (
    <View accessibilityRole="alert" style={styles.banner}>
      <Text style={styles.bannerText}>{t(`events.unavailable.${reason}`)}</Text>
      {shownReason ? <Text style={styles.copy}>{t("events.detail.reason", { reason: shownReason })}</Text> : null}
    </View>
  ) : null;

  if (event.redacted) {
    return <EventScreen title={event.title ?? t("events.detail.title")}>{banner}</EventScreen>;
  }

  const full = event.capacity !== null && event.attendeeCount >= event.capacity && !event.isAttending;
  const canRsvp = !reason;
  const directions = reason === "cancelled" ? null : directionsUrl(event, Platform.OS);
  const today = new Date().toISOString().slice(0, 10);
  const skipped = event.skippedDates.filter((date) => date >= today).map((date) => formatDay(date, locale));
  const address = event.location
    ? [
        event.location.name,
        event.location.addressLine1,
        event.location.addressLine2,
        [event.location.city, event.location.regionName, event.location.postalCode].filter(Boolean).join(", "),
      ]
        .filter(Boolean)
        .join("\n")
    : null;
  const facts: [string, string | null][] = [
    ["when", formatEventDate(event.nextStartsAt, event.timezone, locale)],
    [
      "repeats",
      event.frequency === "once"
        ? null
        : t(`events.repeats.${event.frequency}`, { count: event.interval }) +
          (event.weekdays.length
            ? ` (${event.weekdays.map((day) => t(`events.weekdaysShort.${day}`)).join(", ")})`
            : ""),
    ],
    ["duration", event.durationMinutes ? t("events.detail.minutes", { count: event.durationMinutes }) : null],
    ["where", address],
    ["church", event.church?.name ?? null],
    ["diocese", event.diocese?.name ?? null],
    ["host", event.hostName],
    ["price", formatPrice(event.priceCents, locale, t("events.free"))],
    ["deadline", event.deadline ? formatEventDate(event.deadline, event.timezone, locale) : null],
    [
      "spots",
      event.capacity === null
        ? null
        : t("events.detail.spotsTaken", { count: event.attendeeCount, capacity: event.capacity }),
    ],
    ["audience", event.audiences.map((audience) => t(`events.audiences.${audience}`)).join(", ")],
  ];

  return (
    <EventScreen title={event.title}>
      {banner}
      {event.eventStatus === "in_progress" ? <Text style={styles.live}>{t("events.inProgress")}</Text> : null}
      {skipped.length ? (
        <Text style={styles.question}>{t("events.detail.skippedDates", { dates: skipped.join(", ") })}</Text>
      ) : null}
      {event.imageUrl ? (
        <Image
          accessibilityIgnoresInvertColors
          accessible={false}
          source={{ uri: event.imageUrl }}
          style={styles.image}
        />
      ) : null}
      <View style={styles.card}>
        {facts.map(([key, value]) =>
          value ? (
            <View key={key} style={styles.fact}>
              <Text style={styles.factLabel}>{t(`events.detail.${key}`)}</Text>
              <Text style={styles.copy}>{value}</Text>
            </View>
          ) : null,
        )}
      </View>
      <Text style={styles.copy}>{event.description}</Text>
      {event.faq.length ? (
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            {t("events.detail.faq")}
          </Text>
          {event.faq.map((item) => (
            <View key={item.question} style={styles.fact}>
              <Text style={styles.question}>{item.question}</Text>
              <Text style={styles.copy}>{item.answer}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {actionError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {actionError}
        </Text>
      ) : null}
      {canRsvp ? (
        <Button
          disabled={busy || full}
          onPress={() => void toggleAttendance(!event.isAttending)}
          variant={event.isAttending ? "outline" : "primary"}
        >
          {t(event.isAttending ? "events.detail.cancelRsvp" : full ? "events.detail.full" : "events.detail.rsvp")}
        </Button>
      ) : null}
      {canRsvp && !event.isAttending && !event.isHost ? (
        <Text style={styles.hint}>{t("events.detail.namesShared")}</Text>
      ) : null}
      {event.onlineUrl && reason !== "cancelled" ? (
        <Button onPress={() => void open(event.onlineUrl!)} variant="outline">
          {t("events.detail.joinOnline")}
        </Button>
      ) : event.hasOnlineLink && !event.onlineUrl && canRsvp ? (
        <Text style={styles.hint}>{t("events.detail.onlineAfterRsvp")}</Text>
      ) : null}
      {directions ? (
        <Button onPress={() => void open(directions)} variant="outline">
          {t("events.detail.directions")}
        </Button>
      ) : null}
      {reason !== "cancelled" && !event.hasEnded ? (
        <Button onPress={() => void saveToCalendar(event)} variant="outline">
          {t("events.detail.addToCalendar")}
        </Button>
      ) : null}
      {calendarNote ? (
        <Text accessibilityLiveRegion="polite" style={styles.hint}>
          {t(calendarNote === "added" ? "events.detail.calendarAdded" : "events.detail.calendarDenied")}
        </Text>
      ) : null}
      <Button onPress={() => void share(event.title)} variant="outline">
        {t("events.detail.share")}
      </Button>
      {linkCopied ? <Text style={styles.hint}>{t("events.detail.linkCopied")}</Text> : null}
      {event.eventUrl ? (
        <Button onPress={() => void open(event.eventUrl!)} variant="outline">
          {t("events.detail.moreInfo")}
        </Button>
      ) : null}

      {event.isHost ? <HostTools event={event} locale={locale} onChanged={load} /> : null}
      {event.isHost ? (
        <View style={styles.actions}>
          {event.eventStatus !== "cancelled" ? (
            <Button onPress={() => router.push(`/events/edit/${event.id}` as Href)} variant="outline">
              {t("events.detail.edit")}
            </Button>
          ) : null}
          <Button disabled={busy} onPress={() => setConfirmDelete(true)} variant="warning">
            {t("events.detail.delete")}
          </Button>
        </View>
      ) : reported ? (
        <Text style={styles.copy}>{t("events.detail.reported")}</Text>
      ) : (
        <Button onPress={() => setReporting(true)} variant="ghost">
          {t("events.detail.report")}
        </Button>
      )}

      <ReportContentModal
        onDismiss={(submitted) => {
          setReporting(false);
          if (submitted) setReported(true);
        }}
        targetId={event.id}
        targetType="event"
        visible={reporting}
      />
      <Modal animationType="fade" onRequestClose={() => setConfirmDelete(false)} transparent visible={confirmDelete}>
        <View style={styles.backdrop}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <Text accessibilityRole="header" style={styles.heading}>
              {t("events.detail.deleteTitle")}
            </Text>
            <Text style={styles.copy}>{t("events.detail.deleteCopy")}</Text>
            <View style={styles.actions}>
              <Button onPress={() => setConfirmDelete(false)} size="sm" variant="ghost">
                {t("common.cancel")}
              </Button>
              <Button onPress={() => void remove()} size="sm" variant="warning">
                {t("events.detail.delete")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </EventScreen>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing[2] },
  backdrop: {
    alignItems: "center",
    backgroundColor: theme.colors.background.overlay,
    flex: 1,
    justifyContent: "center",
    padding: theme.spacing[4],
  },
  banner: {
    backgroundColor: theme.colors.semantic.warningSurface,
    borderColor: theme.colors.semantic.warningBorder,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    gap: theme.spacing[1],
    padding: theme.spacing[3],
  },
  bannerText: { ...theme.typography.bodyMedium, color: theme.colors.text.primary },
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
  fact: { gap: 2 },
  factLabel: { ...theme.typography.labelSmall, color: theme.colors.text.muted },
  heading: { ...theme.typography.heading3, color: theme.colors.text.primary },
  hint: { ...theme.typography.bodySmall, color: theme.colors.text.muted },
  image: { aspectRatio: 16 / 9, borderRadius: theme.radii.md, width: "100%" },
  live: { ...theme.typography.label, color: theme.colors.text.warning },
  question: { ...theme.typography.bodyMedium, color: theme.colors.text.primary },
}));
