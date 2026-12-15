import Feather from "@expo/vector-icons/Feather";
import { useFocusEffect, useRouter } from "expo-router";
import type { Href } from "expo-router";
import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { IconButton } from "@/components";
import { Button, Card } from "@/components/ui";
import { updateCurrentUserProfile } from "@/features/profile/profile.api";
import { ZipCodeDialog } from "@/features/profile/components/ZipCodeDialog";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

import { getCommunityEvents } from "../events.api";
import type { CommunityEvents } from "../events.types";
import { EventCard } from "./EventCard";

/** Catholic events near the saved ZIP, or the national picks with a prompt to add one. */
export function CommunityEventsSection() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const router = useRouter();
  const [result, setResult] = useState<CommunityEvents | null>(null);
  const [failed, setFailed] = useState(false);
  const [zipVisible, setZipVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setResult(await getCommunityEvents());
      setFailed(false);
    } catch (error) {
      logDevelopmentError("loading Community events", error);
      setFailed(true);
    }
  }, []);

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
      logDevelopmentError("saving the ZIP code from Community", error);
      return false;
    } finally {
      setSaving(false);
    }
  }

  // One preview here; the rest, with filters, are a tap away.
  const next = result?.events.find((event) => event.eventStatus !== "cancelled");

  return (
    <Card
      testID="community-events-section"
      style={styles.section}
      padding="none"
      variant="warning"
      header={
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            {t("events.title")}
          </Text>
          <IconButton accessibilityLabel={t("events.create")} onPress={() => router.push("/events/new" as Href)}>
            <Feather accessible={false} color={theme.colors.icon.primary} name="plus" size={theme.sizes.iconSmall} />
          </IconButton>
        </View>
      }
      footer={
        <Button
          fullWidth
          onPress={() => router.push("/events" as Href)}
          rightIcon={<Feather color={theme.colors.text.link} name="arrow-right" size={theme.sizes.iconSmall} />}
          variant="ghost"
        >
          {t("events.viewMore")}
        </Button>
      }
    >
      <View style={styles.content}>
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

        {result?.scope === "national" ? (
          <View style={styles.notice}>
            <Text style={styles.copy}>{t("events.zipPrompt")}</Text>
            <Button onPress={() => setZipVisible(true)} size="sm">
              {t("events.addZip")}
            </Button>
          </View>
        ) : null}

        {result && result.events.length === 0 ? (
          <Text style={styles.copy}>{t(result.scope === "local" ? "events.emptyLocal" : "events.empty")}</Text>
        ) : null}

        {next ? <EventCard event={next} onPress={() => router.push(`/events/${next.id}` as Href)} /> : null}
      </View>

      <ZipCodeDialog
        isSaving={saving}
        onDismiss={() => setZipVisible(false)}
        onSave={saveZip}
        value={null}
        visible={zipVisible}
      />
    </Card>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  copy: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  content: { gap: theme.spacing[2], paddingHorizontal: theme.spacing[3], paddingVertical: theme.spacing[1] },
  header: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing[2],
    justifyContent: "space-between",
  },
  notice: {
    alignItems: "flex-start",
    backgroundColor: theme.colors.surface.tertiary,
    borderRadius: theme.radii.md,
    gap: theme.spacing[2],
    padding: theme.spacing[3],
  },
  section: {
    marginBottom: theme.spacing[4],
    width: "100%",
  },
  title: { ...theme.typography.heading3, color: theme.colors.text.warning, flexShrink: 1 },
}));
