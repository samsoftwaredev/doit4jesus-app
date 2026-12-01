import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

import type { DailyReading } from "../liturgy.types";
import { READING_TYPE_TRANSLATION_KEYS } from "../reading-type";

interface ScriptureReadingRowProps {
  completed: boolean;
  /** Opens this reading on its own full page. */
  onOpen: () => void;
  reading: DailyReading;
}

/** One reading in Today's Scripture list: its type and citation, a check once read, and a chevron to open it. */
export function ScriptureReadingRow({ completed, onOpen, reading }: ScriptureReadingRowProps) {
  const { t } = useTranslation();
  const styles = useThemedStyles(styleSheet);
  const readingType = t(READING_TYPE_TRANSLATION_KEYS[reading.type]);

  return (
    <Pressable
      accessibilityHint={t("liturgy.reading.openHint")}
      accessibilityLabel={t("liturgy.reading.openLabel", { citation: reading.citation, type: readingType })}
      accessibilityRole="button"
      onPress={onOpen}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.icon, completed && styles.completedIcon]}>
        <MaterialCommunityIcons
          color={completed ? theme.colors.text.success : theme.colors.gold.pale}
          name="book-open-page-variant-outline"
          size={19}
        />
      </View>
      <View style={styles.copy}>
        <Text style={styles.type}>{readingType}</Text>
        <Text style={styles.citation}>{reading.citation}</Text>
      </View>
      <View style={styles.disclosure}>
        <Text style={[styles.read, completed && styles.completedText]}>{t("liturgy.reading.read")}</Text>
        {completed ? (
          <MaterialCommunityIcons color={theme.colors.semantic.success} name="check-circle" size={19} />
        ) : (
          <MaterialCommunityIcons color={theme.colors.text.muted} name="chevron-right" size={22} />
        )}
      </View>
    </Pressable>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  citation: {
    ...theme.typography.body,
    color: theme.colors.text.primary,
    marginTop: theme.spacing[0.5],
  },
  completedIcon: {
    backgroundColor: "rgba(105, 196, 124, 0.12)",
    borderColor: theme.colors.semantic.successBorder,
  },
  completedText: { color: theme.colors.text.success },
  copy: { flex: 1, minWidth: theme.spacing[0], paddingRight: theme.spacing[2] },
  disclosure: {
    alignItems: "center",
    flexDirection: "row",
    gap: theme.spacing[1],
    minHeight: 44,
    paddingLeft: theme.spacing[1],
  },
  icon: {
    alignItems: "center",
    backgroundColor: "rgba(197, 142, 56, 0.09)",
    borderColor: theme.colors.gold.strong,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    height: 40,
    justifyContent: "center",
    marginRight: theme.spacing[3],
    width: 40,
  },
  pressed: { opacity: theme.opacity.muted },
  read: { ...theme.typography.label, color: theme.colors.gold.pale },
  row: {
    alignItems: "center",
    borderTopColor: theme.colors.border.subtle,
    borderTopWidth: theme.borderWidths.hairline,
    flexDirection: "row",
    minHeight: 44,
    paddingVertical: theme.spacing[3],
  },
  type: {
    ...theme.typography.labelSmall,
    color: theme.colors.text.muted,
    letterSpacing: theme.letterSpacing.wide,
  },
}));
