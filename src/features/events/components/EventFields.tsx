import type { ComponentProps } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

export function EventTextField({ label, multiline, ...props }: ComponentProps<typeof TextInput> & { label: string }) {
  const styles = useThemedStyles(styleSheet);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        placeholderTextColor={theme.colors.text.subtle}
        style={[styles.input, multiline && styles.multiline]}
        {...props}
      />
    </View>
  );
}

/** A row of toggle chips. The caller decides what pressing one does to the selection. */
export function EventChoiceField<Value extends string | number>({
  label,
  labelFor,
  onPress,
  options,
  selected,
}: {
  label: string;
  labelFor: (option: Value) => string;
  onPress: (option: Value) => void;
  options: readonly Value[];
  selected: readonly Value[];
}) {
  const styles = useThemedStyles(styleSheet);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              key={option}
              onPress={() => onPress(option)}
              style={[styles.chip, active && styles.chipSelected]}
            >
              <Text style={[styles.chipText, active && styles.chipTextSelected]}>{labelFor(option)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  chip: {
    borderColor: theme.colors.border.default,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: theme.sizes.touchTarget,
    paddingHorizontal: theme.spacing[3],
  },
  chipSelected: { backgroundColor: theme.colors.surface.green, borderColor: theme.colors.border.success },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing[2] },
  chipText: { ...theme.typography.bodySmall, color: theme.colors.text.secondary },
  chipTextSelected: { color: theme.colors.text.primary, fontWeight: "700" },
  field: { gap: theme.spacing[1] },
  input: {
    ...theme.typography.body,
    backgroundColor: theme.colors.background.deep,
    borderColor: theme.colors.border.interactive,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    color: theme.colors.text.primary,
    minHeight: theme.sizes.inputHeight,
    paddingHorizontal: theme.spacing[3],
  },
  label: { ...theme.typography.label, color: theme.colors.text.secondary },
  multiline: { minHeight: 112, paddingVertical: theme.spacing[2], textAlignVertical: "top" },
}));
