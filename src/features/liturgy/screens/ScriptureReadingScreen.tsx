import { useBackNavigation } from "@/components/navigation/useBackNavigation";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { AtmosphericSafeAreaView } from "@/components/atmospheric-safe-area-view";
import { BackHeader } from "@/components/navigation/BackHeader";
import { Button } from "@/components/ui";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

import { useLiturgySession } from "../liturgy-session";
import type { DailyReading } from "../liturgy.types";
import { READING_TYPE_TRANSLATION_KEYS } from "../reading-type";

export type ScriptureReadingScreenProps = {
  readingId: string;
};

/**
 * One Scripture reading on its own page. Reaching the end of the text unlocks "Mark as Read", which saves it through
 * the same completion logic the Mass tab uses. Chevrons move to the previous and next reading of the day.
 */
export function ScriptureReadingScreen({ readingId }: ScriptureReadingScreenProps) {
  const session = useLiturgySession();
  const router = useRouter();
  const goBack = useBackNavigation("/mass");
  const { t } = useTranslation();
  const styles = useThemedStyles(styleSheet);

  const readings = session?.readings ?? [];
  const index = readings.findIndex((candidate) => candidate.id === readingId);
  // The day's readings only live in app state, so a fresh page load has nothing to show; go back to the Mass tab.
  if (!session || index < 0) return <Redirect href="/mass" />;

  const reading = readings[index];
  const previous = index > 0 ? readings[index - 1] : null;
  const next = index < readings.length - 1 ? readings[index + 1] : null;
  const typeName = (target: DailyReading) => t(READING_TYPE_TRANSLATION_KEYS[target.type]);
  const completedCount = readings.filter((candidate) => session.completedReadingIds.includes(candidate.id)).length;
  const goTo = (target: DailyReading) => router.setParams({ readingId: target.id });

  return (
    <AtmosphericSafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <BackHeader description={reading.citation} onBack={goBack} title={typeName(reading)} />
      <Text
        accessibilityLabel={t("liturgy.readings.completedCountLabel", {
          completed: completedCount,
          total: readings.length,
        })}
        style={styles.progress}
      >
        {t("liturgy.readings.completedCount", { completed: completedCount, total: readings.length })}
      </Text>

      <ReadingBody
        completed={session.completedReadingIds.includes(reading.id)}
        footer={
          <View style={styles.navigation}>
            {previous ? (
              <Button
                accessibilityLabel={t("liturgy.reading.goToLabel", { type: typeName(previous) })}
                leftIcon={
                  <MaterialCommunityIcons color={theme.colors.semantic.success} name="chevron-left" size={18} />
                }
                onPress={() => goTo(previous)}
                size="sm"
                style={styles.navigationButton}
                variant="outline"
              >
                {typeName(previous)}
              </Button>
            ) : (
              <View style={styles.navigationButton} />
            )}
            {next ? (
              <Button
                accessibilityLabel={t("liturgy.reading.goToLabel", { type: typeName(next) })}
                onPress={() => goTo(next)}
                rightIcon={
                  <MaterialCommunityIcons color={theme.colors.semantic.success} name="chevron-right" size={18} />
                }
                size="sm"
                style={styles.navigationButton}
                variant="outline"
              >
                {typeName(next)}
              </Button>
            ) : (
              <View style={styles.navigationButton} />
            )}
          </View>
        }
        key={reading.id}
        onComplete={session.completeReading}
        reading={reading}
        typeName={typeName(reading)}
      />
    </AtmosphericSafeAreaView>
  );
}

type ReadingBodyProps = {
  completed: boolean;
  footer: React.ReactNode;
  onComplete: (readingId: string) => Promise<void>;
  reading: DailyReading;
  typeName: string;
};

/** The reading text with end-of-text detection and the completion button; remounted for each reading. */
function ReadingBody({ completed, footer, onComplete, reading, typeName }: ReadingBodyProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(styleSheet);
  const contentHeight = useRef(0);
  const viewportHeight = useRef(0);
  const [hasReachedEnd, setHasReachedEnd] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const updateEndState = useCallback((offsetY: number) => {
    if (contentHeight.current <= 0 || viewportHeight.current <= 0) return;
    if (offsetY + viewportHeight.current >= contentHeight.current - 24) setHasReachedEnd(true);
  }, []);

  const complete = useCallback(async () => {
    if (completed || !hasReachedEnd) return;
    setIsCompleting(true);
    setSaveError(null);
    try {
      await onComplete(reading.id);
    } catch (error) {
      logDevelopmentError("saving a completed Scripture reading", error);
      setSaveError(t("liturgy.reading.saveError"));
    } finally {
      setIsCompleting(false);
    }
  }, [completed, hasReachedEnd, onComplete, reading.id, t]);

  return (
    <>
      <ScrollView
        accessibilityLabel={t("liturgy.reading.scriptureLabel", { citation: reading.citation, type: typeName })}
        contentContainerStyle={styles.readingContent}
        onContentSizeChange={(_, height) => {
          contentHeight.current = height;
          updateEndState(0);
        }}
        onLayout={(event) => {
          viewportHeight.current = event.nativeEvent.layout.height;
          updateEndState(0);
        }}
        onScroll={(event) => updateEndState(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        style={styles.readingScroll}
        testID="scripture-reading-scroll"
      >
        <Text selectable style={styles.scripture}>
          {reading.text}
        </Text>
        <View accessibilityLabel={t("liturgy.reading.endLabel")} style={styles.endMarker}>
          <MaterialCommunityIcons color={theme.colors.semantic.success} name="check-circle-outline" size={18} />
          <Text style={styles.endCopy}>{t("liturgy.reading.endCopy")}</Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {saveError ? (
          <Text accessibilityRole="alert" style={styles.saveError}>
            {saveError}
          </Text>
        ) : null}
        <Button
          accessibilityHint={hasReachedEnd || completed ? undefined : t("liturgy.reading.scrollHint")}
          disabled={!hasReachedEnd || completed}
          fullWidth
          loading={isCompleting}
          onPress={() => void complete()}
          variant={completed ? "outline" : "primary"}
        >
          {completed
            ? t("liturgy.reading.completed")
            : hasReachedEnd
              ? t("liturgy.reading.markRead")
              : t("liturgy.reading.readToEnd")}
        </Button>
        {footer}
      </View>
    </>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  endCopy: {
    ...theme.typography.bodySmall,
    color: theme.colors.text.success,
    flex: 1,
    marginLeft: theme.spacing[2],
  },
  endMarker: {
    alignItems: "center",
    borderTopColor: theme.colors.border.subtle,
    borderTopWidth: theme.borderWidths.hairline,
    flexDirection: "row",
    marginTop: theme.spacing[5],
    paddingTop: theme.spacing[3],
  },
  footer: { gap: theme.spacing[3], paddingHorizontal: theme.spacing[4], paddingVertical: theme.spacing[3] },
  navigation: { flexDirection: "row", gap: theme.spacing[3], justifyContent: "space-between" },
  navigationButton: { flex: 1 },
  progress: {
    ...theme.typography.labelSmall,
    color: theme.colors.text.muted,
    paddingHorizontal: theme.spacing[4],
    textAlign: "right",
  },
  readingContent: { padding: theme.spacing[4] },
  readingScroll: { flex: 1 },
  safeArea: { backgroundColor: theme.colors.background.primary, flex: 1 },
  saveError: { ...theme.typography.bodySmall, color: theme.colors.text.danger },
  scripture: {
    ...theme.typography.body,
    color: theme.colors.text.primary,
    fontFamily: theme.fontFamilies.devotional,
    lineHeight: theme.lineHeights.xl,
  },
}));
