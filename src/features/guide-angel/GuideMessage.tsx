import { Text, View } from "react-native";

import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import type { GuidePose } from "./angel-animation";
import { GuideAngel } from "./GuideAngel";

export type GuideMessageProps = {
  message: string;
  pose?: GuidePose;
  /** Viewport size of the angel; defaults to a phone-friendly 116dp. */
  size?: number;
  testID?: string;
};

/** Gabi flying beside a speech bubble that tells the user what to do next. */
export function GuideMessage({ message, pose = "wave", size = 116, testID = "guide-message" }: GuideMessageProps) {
  const styles = useThemedStyles(styleSheet);
  const { isLargeText } = useResponsiveLayout();

  return (
    <View style={[styles.row, isLargeText && styles.stacked]} testID={testID}>
      <GuideAngel pose={pose} size={size} />
      <View style={styles.bubbleFrame}>
        <View pointerEvents="none" style={[styles.tail, isLargeText && styles.tailTop]} />
        <View style={styles.bubble}>
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {message}
          </Text>
        </View>
      </View>
    </View>
  );
}

const TAIL_SIZE = 14;

const styleSheet = createThemedStyles((theme) => ({
  bubble: {
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.gold.strong,
    borderRadius: theme.radii.lg,
    borderWidth: theme.borderWidths.thin,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
  },
  bubbleFrame: { flex: 1, minWidth: theme.spacing[0], position: "relative" },
  message: { ...theme.typography.body, color: theme.colors.text.primary },
  row: { alignItems: "center", flexDirection: "row", gap: theme.spacing[2], width: "100%" },
  stacked: { alignItems: "stretch", flexDirection: "column" },
  tail: {
    backgroundColor: theme.colors.surface.primary,
    borderBottomColor: theme.colors.gold.strong,
    borderBottomWidth: theme.borderWidths.thin,
    borderLeftColor: theme.colors.gold.strong,
    borderLeftWidth: theme.borderWidths.thin,
    height: TAIL_SIZE,
    left: -TAIL_SIZE / 2 + 1,
    position: "absolute",
    top: "50%",
    transform: [{ translateY: -TAIL_SIZE / 2 }, { rotate: "45deg" }],
    width: TAIL_SIZE,
    zIndex: 1,
  },
  tailTop: { left: "50%", top: -TAIL_SIZE / 2 + 1, transform: [{ translateX: -TAIL_SIZE / 2 }, { rotate: "135deg" }] },
}));
