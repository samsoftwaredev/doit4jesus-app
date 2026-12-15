import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { ZipCodeDialog } from "@/features/profile/components/ZipCodeDialog";
import { updateCurrentUserProfile } from "@/features/profile/profile.api";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { EventCard } from "../components/EventCard";
import { DateTimeField } from "../components/DateTimeField";
import { EventChoiceField } from "../components/EventFields";
import { EventScreen } from "../components/EventScreen";
import { getChurchEvents, getCommunityEvents } from "../events.api";
import { DATE_FILTERS, DISTANCE_FILTERS, NO_FILTERS, PRICE_FILTERS, toCommunityFilters } from "../events.filters";
import { EVENT_AUDIENCES, type CommunityEvents } from "../events.types";

/** Every event near the reader with filters, or one church's events when opened from its page. */
export function BrowseEventsScreen() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const router = useRouter();
  const { churchId } = useLocalSearchParams<{ churchId?: string }>();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [result, setResult] = useState<CommunityEvents | null>(null);
  const [failed, setFailed] = useState(false);
  const [zipVisible, setZipVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  // Half-typed custom dates are ignored, so only a change to the query reloads.
  const query = JSON.stringify(toCommunityFilters(filters));

  const load = useCallback(async () => {
    try {
      setResult(
        churchId
          ? { scope: "local", events: await getChurchEvents(churchId) }
          : await getCommunityEvents(JSON.parse(query)),
      );
      setFailed(false);
    } catch (error) {
      logDevelopmentError("browsing events", error);
      setFailed(true);
    }
  }, [churchId, query]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function saveZip(postalCode: string | null): Promise<boolean> {
    setSaving(true);
    try {
      await updateCurrentUserProfile({ postalCode });
      await load();
      return true;
    } catch (error) {
      logDevelopmentError("saving the ZIP code while browsing", error);
      return false;
    } finally {
      setSaving(false);
    }
  }

  const filtered = query !== "{}";

  return (
    <EventScreen title={t(churchId ? "events.browse.church" : "events.browse.title")}>
      <View style={styles.actions}>
        <Button onPress={() => router.push("/events/mine" as Href)} size="sm" variant="ghost">
          {t("events.mine")}
        </Button>
        <Button onPress={() => router.push("/events/new" as Href)} size="sm" variant="outline">
          {t("events.create")}
        </Button>
      </View>

      {churchId ? null : (
        <View style={styles.filters}>
          <EventChoiceField
            label={t("events.browse.audience")}
            labelFor={(audience) => t(`events.audiences.${audience}`)}
            onPress={(audience) =>
              setFilters((current) => ({
                ...current,
                audiences: current.audiences.includes(audience)
                  ? current.audiences.filter((item) => item !== audience)
                  : [...current.audiences, audience],
              }))
            }
            options={EVENT_AUDIENCES.filter((audience) => audience !== "all")}
            selected={filters.audiences}
          />
          <EventChoiceField
            label={t("events.browse.when")}
            labelFor={(when) => t(`events.browse.${when}`)}
            onPress={(when) => setFilters((current) => ({ ...current, when }))}
            options={DATE_FILTERS}
            selected={[filters.when]}
          />
          {filters.when === "custom" ? (
            <>
              <DateTimeField
                label={t("events.browse.from")}
                mode="date"
                onChange={(from) => setFilters((current) => ({ ...current, from }))}
                optional
                value={filters.from}
              />
              <DateTimeField
                label={t("events.browse.to")}
                mode="date"
                onChange={(to) => setFilters((current) => ({ ...current, to }))}
                optional
                value={filters.to}
              />
            </>
          ) : null}
          {result?.scope === "local" ? (
            <EventChoiceField
              label={t("events.browse.distance")}
              labelFor={(miles) => (miles ? t("events.browse.miles", { count: miles }) : t("events.browse.any"))}
              onPress={(maxMiles) => setFilters((current) => ({ ...current, maxMiles }))}
              options={DISTANCE_FILTERS}
              selected={[filters.maxMiles]}
            />
          ) : null}
          <EventChoiceField
            label={t("events.browse.price")}
            labelFor={(price) =>
              price === -1
                ? t("events.browse.any")
                : price === 0
                  ? t("events.free")
                  : t("events.browse.upTo", { count: price })
            }
            onPress={(maxPrice) => setFilters((current) => ({ ...current, maxPrice }))}
            options={PRICE_FILTERS}
            selected={[filters.maxPrice]}
          />
          {filtered ? (
            <Button onPress={() => setFilters(NO_FILTERS)} size="sm" variant="ghost">
              {t("events.browse.clear")}
            </Button>
          ) : null}
        </View>
      )}

      {!churchId && result?.scope === "national" ? (
        <View style={styles.notice}>
          <Text style={styles.copy}>{t("events.zipPrompt")}</Text>
          <Text style={styles.copy}>{t("events.browse.needZip")}</Text>
          <Button onPress={() => setZipVisible(true)} size="sm">
            {t("events.addZip")}
          </Button>
        </View>
      ) : null}

      {failed ? (
        <View style={styles.notice}>
          <Text accessibilityRole="alert" style={styles.copy}>
            {t("events.loadError")}
          </Text>
          <Button onPress={() => void load()} size="sm" variant="outline">
            {t("common.retry")}
          </Button>
        </View>
      ) : null}

      {result && result.events.length === 0 ? (
        <Text style={styles.copy}>
          {t(
            churchId
              ? "events.browse.churchEmpty"
              : filtered
                ? "events.browse.noMatches"
                : result.scope === "local"
                  ? "events.emptyLocal"
                  : "events.empty",
          )}
        </Text>
      ) : null}
      {result?.events.map((event) => (
        <EventCard event={event} key={event.id} onPress={() => router.push(`/events/${event.id}` as Href)} />
      ))}

      <ZipCodeDialog
        isSaving={saving}
        onDismiss={() => setZipVisible(false)}
        onSave={saveZip}
        value={null}
        visible={zipVisible}
      />
    </EventScreen>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing[2], justifyContent: "flex-end" },
  copy: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  filters: { gap: theme.spacing[3] },
  notice: {
    alignItems: "flex-start",
    backgroundColor: theme.colors.surface.tertiary,
    borderRadius: theme.radii.md,
    gap: theme.spacing[2],
    padding: theme.spacing[3],
  },
}));
