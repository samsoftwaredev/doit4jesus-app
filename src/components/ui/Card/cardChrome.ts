import type { TextStyle, ViewStyle } from "react-native";

import type { AppTheme } from "@/theme/tokens";

/** Shared outline every card uses: gold hairline border and large rounded corners. */
export function cardChrome(theme: AppTheme): ViewStyle {
  return {
    borderColor: theme.colors.gold.strong,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
  };
}

/** Shared card heading typography so every card title uses the same font, size and color. */
export function cardTitleStyle(theme: AppTheme): TextStyle {
  return {
    ...theme.typography.heading3,
    color: theme.colors.gold.pale,
    fontFamily: theme.fontFamilies.devotional,
  };
}

/** Shared icon size and color used beside card headings. */
export function cardIconProps(theme: AppTheme): { color: string; size: number } {
  return { color: theme.colors.gold.pale, size: theme.sizes.iconMedium };
}
