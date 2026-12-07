import Feather from "@expo/vector-icons/Feather";
import type { ComponentProps } from "react";
import { Text, View, type StyleProp, type ViewStyle } from "react-native";

import { cardIconProps, cardTitleStyle } from "@/components/ui/Card/cardChrome";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { useAppTheme } from "@/theme/AppThemeProvider";

export type CardHeadingProps = {
  icon: ComponentProps<typeof Feather>["name"];
  style?: StyleProp<ViewStyle>;
  title: string;
};

/** Icon-and-title heading shared by every card so headers look identical across the app. */
export function CardHeading({ icon, style, title }: CardHeadingProps) {
  const styles = useThemedStyles(styleSheet);
  const { theme } = useAppTheme();
  const iconProps = cardIconProps(theme);
  return (
    <View style={[styles.row, style]}>
      <Feather accessible={false} color={iconProps.color} name={icon} size={iconProps.size} />
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  row: { alignItems: "center", flexDirection: "row", gap: theme.spacing[2], minWidth: 0, width: "100%" },
  title: { ...cardTitleStyle(theme), flexShrink: 1 },
}));
