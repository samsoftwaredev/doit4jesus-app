import { useLocalSearchParams, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { resolvePostalCode, searchChurches } from "@/features/churches/churches.api";
import type { ChurchSummary, DioceseFilter } from "@/features/churches/churches.types";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { EventChoiceField, EventTextField } from "../components/EventFields";
import { DateTimeField } from "../components/DateTimeField";
import { EventScreen } from "../components/EventScreen";
import { PhotoField } from "../components/PhotoField";
import { EventApiError, getEvent, saveEvent } from "../events.api";
import { DURATION_UNITS, blankEventDraft, draftFromEvent, toEventInput, type EventDraft } from "../events.draft";
import { EVENT_AUDIENCES, EVENT_FREQUENCIES, EVENT_TYPES } from "../events.types";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const SERVER_REASONS = [
  "EVENT_IN_THE_PAST",
  "EVENT_DIOCESE_REQUIRED",
  "INVALID_EVENT_POSTAL_CODE",
  "EVENT_LIMIT_REACHED",
  "EVENT_CANCELLED",
];

const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Chicago";

/** Creates an event, or edits the one named by the route. */
export function EventFormScreen() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();
  const [draft, setDraft] = useState<EventDraft>(() => blankEventDraft(deviceTimezone()));
  const [ready, setReady] = useState(!eventId);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [churchQuery, setChurchQuery] = useState("");
  const [churches, setChurches] = useState<ChurchSummary[]>([]);
  const [dioceses, setDioceses] = useState<DioceseFilter[]>([]);

  const set = <Key extends keyof EventDraft>(key: Key, value: EventDraft[Key]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (!eventId) return;
    let active = true;
    void getEvent(eventId)
      .then((event) => {
        if (!active) return;
        if (event.redacted || !event.isHost) throw new Error("Only the host can edit an event.");
        setDraft(draftFromEvent(event));
        setReady(true);
      })
      .catch((loadError) => {
        logDevelopmentError("loading an event to edit", loadError);
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  // The ZIP decides which dioceses a non-church event can belong to.
  const zip = draft.postalCode.trim().slice(0, 5);
  useEffect(() => {
    setDioceses([]);
    if (!/^\d{5}$/u.test(zip)) return;
    let active = true;
    void resolvePostalCode(zip)
      .then((area) => {
        if (active) setDioceses(area.dioceses);
      })
      .catch((lookupError) => logDevelopmentError("looking up the event diocese", lookupError));
    return () => {
      active = false;
    };
  }, [zip]);

  async function findChurches(): Promise<void> {
    try {
      const page = await searchChurches({ country: "US", limit: 8, q: churchQuery.trim() });
      setChurches(page.data);
    } catch (searchError) {
      logDevelopmentError("searching churches for an event", searchError);
      setError(t("events.form.errors.generic"));
    }
  }

  async function submit(): Promise<void> {
    const result = toEventInput(draft);
    if ("error" in result) {
      setError(t(`events.form.errors.${result.error}`));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const saved = await saveEvent(eventId ?? null, result.input);
      router.replace(`/events/${saved.id}` as Href);
    } catch (saveError) {
      logDevelopmentError("saving an event", saveError);
      const reason = saveError instanceof EventApiError ? saveError.reason : null;
      setError(t(`events.form.errors.${reason && SERVER_REASONS.includes(reason) ? reason : "generic"}`));
      setSaving(false);
    }
  }

  const title = t(eventId ? "events.form.editTitle" : "events.create");
  if (!ready) {
    return (
      <EventScreen title={title}>
        {loadFailed ? (
          <Text accessibilityRole="alert" style={styles.copy}>
            {t("events.loadError")}
          </Text>
        ) : null}
      </EventScreen>
    );
  }

  type TextKey = {
    [Key in keyof EventDraft]: EventDraft[Key] extends string ? Key : never;
  }[keyof EventDraft];
  const field = (key: TextKey, extra: Partial<Parameters<typeof EventTextField>[0]> = {}) => (
    <EventTextField
      label={t(`events.form.${key}`)}
      onChangeText={(value) => set(key, value as never)}
      value={draft[key] as string}
      {...extra}
    />
  );
  const toggle = <Value,>(values: Value[], value: Value): Value[] =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
  const needsAddress = draft.eventType !== "online" && !draft.church;

  return (
    <EventScreen title={title}>
      <Text style={styles.copy}>{t(eventId ? "events.form.editNotice" : "events.form.createNotice")}</Text>
      {field("title", { maxLength: 160 })}
      {field("description", { maxLength: 10_000, multiline: true })}
      <EventChoiceField
        label={t("events.form.eventType")}
        labelFor={(type) => t(`events.types.${type}`)}
        onPress={(type) => set("eventType", type)}
        options={EVENT_TYPES}
        selected={[draft.eventType]}
      />
      {draft.eventType !== "physical" ? (
        <View style={styles.group}>
          {field("onlineUrl", { autoCapitalize: "none", keyboardType: "url" })}
          <Text style={styles.hint}>{t("events.form.onlineUrlHint")}</Text>
        </View>
      ) : null}

      {draft.church ? (
        <View style={styles.group}>
          <Text style={styles.copy}>{t("events.form.churchSelected", { name: draft.church.name })}</Text>
          <Button onPress={() => set("church", null)} size="sm" variant="ghost">
            {t("events.form.removeChurch")}
          </Button>
        </View>
      ) : (
        <View style={styles.group}>
          <EventTextField label={t("events.form.church")} onChangeText={setChurchQuery} value={churchQuery} />
          <Button
            disabled={churchQuery.trim().length < 2}
            onPress={() => void findChurches()}
            size="sm"
            variant="outline"
          >
            {t("events.form.findChurch")}
          </Button>
          {churches.map((church) => (
            <Button
              key={church.id}
              onPress={() => {
                setDraft((current) => ({
                  ...current,
                  church: { id: church.id, name: church.name },
                  // Church events keep the church's clock.
                  timezone: church.timezone,
                }));
                setChurches([]);
              }}
              size="sm"
              variant="ghost"
            >
              {`${church.name} · ${church.city}`}
            </Button>
          ))}
        </View>
      )}

      {needsAddress ? (
        <>
          {field("locationName")}
          {field("addressLine1")}
          {field("addressLine2")}
          {field("city")}
          {field("regionName")}
        </>
      ) : null}
      {!draft.church ? field("postalCode", { keyboardType: "numbers-and-punctuation", maxLength: 10 }) : null}
      {!draft.church && dioceses.length > 0 ? (
        <EventChoiceField
          label={t("events.form.diocese")}
          labelFor={(id) => dioceses.find((diocese) => diocese.id === id)?.name ?? id}
          onPress={(id) => set("dioceseId", id)}
          options={dioceses.map((diocese) => diocese.id)}
          selected={dioceses.length === 1 ? [dioceses[0]!.id] : draft.dioceseId ? [draft.dioceseId] : []}
        />
      ) : null}

      <DateTimeField
        label={t("events.form.date")}
        mode="date"
        onChange={(value) => set("date", value)}
        value={draft.date}
      />
      <DateTimeField
        label={t("events.form.time")}
        mode="time"
        onChange={(value) => set("time", value)}
        value={draft.time}
      />
      <Text style={styles.hint}>{t("events.form.timezoneHint", { timezone: draft.timezone })}</Text>
      {field("durationValue", { keyboardType: "decimal-pad" })}
      <EventChoiceField
        label={t("events.form.durationUnit")}
        labelFor={(unit) => t(`events.form.units.${unit}`)}
        onPress={(unit) => set("durationUnit", unit)}
        options={Object.keys(DURATION_UNITS) as (keyof typeof DURATION_UNITS)[]}
        selected={[draft.durationUnit]}
      />
      <EventChoiceField
        label={t("events.form.frequency")}
        labelFor={(frequency) => t(`events.frequencies.${frequency}`)}
        onPress={(frequency) => set("frequency", frequency)}
        options={EVENT_FREQUENCIES}
        selected={[draft.frequency]}
      />
      {draft.frequency !== "once" ? (
        <>
          {field("interval", { keyboardType: "number-pad" })}
          {draft.frequency === "weekly" ? (
            <EventChoiceField
              label={t("events.form.weekdays")}
              labelFor={(day) => t(`events.weekdaysShort.${day}`)}
              onPress={(day) => set("weekdays", toggle<number>(draft.weekdays, day))}
              options={WEEKDAYS}
              selected={draft.weekdays}
            />
          ) : null}
          <DateTimeField
            label={t("events.form.seriesEndsOn")}
            mode="date"
            onChange={(value) => set("seriesEndsOn", value)}
            optional
            value={draft.seriesEndsOn}
          />
        </>
      ) : null}

      {field("price", { keyboardType: "decimal-pad" })}
      {field("capacity", { keyboardType: "number-pad" })}
      <DateTimeField
        label={t("events.form.deadlineDate")}
        mode="date"
        onChange={(value) => set("deadlineDate", value)}
        optional
        value={draft.deadlineDate}
      />
      {draft.deadlineDate ? (
        <DateTimeField
          label={t("events.form.deadlineTime")}
          mode="time"
          onChange={(value) => set("deadlineTime", value)}
          optional
          value={draft.deadlineTime}
        />
      ) : null}
      <EventChoiceField
        label={t("events.form.audiences")}
        labelFor={(audience) => t(`events.audiences.${audience}`)}
        onPress={(audience) => set("audiences", toggle(draft.audiences, audience))}
        options={EVENT_AUDIENCES}
        selected={draft.audiences}
      />

      {draft.faq.map((item, index) => (
        <View key={index} style={styles.group}>
          {(["question", "answer"] as const).map((part) => (
            <EventTextField
              key={part}
              label={t(`events.form.${part}`, { number: index + 1 })}
              multiline={part === "answer"}
              onChangeText={(value) =>
                set(
                  "faq",
                  draft.faq.map((entry, position) => (position === index ? { ...entry, [part]: value } : entry)),
                )
              }
              value={item[part]}
            />
          ))}
        </View>
      ))}
      <Button
        disabled={draft.faq.length >= 20}
        onPress={() => set("faq", [...draft.faq, { answer: "", question: "" }])}
        size="sm"
        variant="ghost"
      >
        {t("events.form.addFaq")}
      </Button>
      <PhotoField onChange={(url) => set("imageUrl", url)} value={draft.imageUrl} />
      {field("eventUrl", { autoCapitalize: "none", keyboardType: "url" })}

      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Button disabled={saving} loading={saving} onPress={() => void submit()}>
        {t(eventId ? "common.save" : "events.form.submit")}
      </Button>
    </EventScreen>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  copy: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  error: { ...theme.typography.bodySmall, color: theme.colors.text.danger },
  group: { gap: theme.spacing[2] },
  hint: { ...theme.typography.caption, color: theme.colors.text.muted },
}));
