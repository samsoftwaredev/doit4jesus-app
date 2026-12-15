import { createElement } from "react";
import { Text, View } from "react-native";

import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

import type { DateTimeFieldProps } from "./DateTimeField.types";

/** The browser's own date and time inputs, which already use the formats the form expects. */
export function DateTimeField({ label, value, onChange, mode }: DateTimeFieldProps) {
  const styles = useThemedStyles(styleSheet);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {createElement("input", {
        "aria-label": label,
        onChange: (event: { target: { value: string } }) => onChange(event.target.value),
        style: {
          background: theme.colors.background.deep,
          border: `1px solid ${theme.colors.border.interactive}`,
          borderRadius: theme.radii.md,
          color: theme.colors.text.primary,
          font: "inherit",
          minHeight: theme.sizes.inputHeight,
          padding: `0 ${theme.spacing[3]}px`,
        },
        type: mode,
        value,
      })}
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  field: { gap: theme.spacing[1] },
  label: { ...theme.typography.label, color: theme.colors.text.secondary },
}));
