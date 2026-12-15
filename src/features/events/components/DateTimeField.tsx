import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { useState } from "react";
import { Platform, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { fromPickerDate, toPickerDate } from "../events.format";
import type { DateTimeFieldProps } from "./DateTimeField.types";

/** The system date or time picker on iOS and Android. The web version is in DateTimeField.web.tsx. */
export function DateTimeField({ label, value, onChange, mode, optional }: DateTimeFieldProps) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  // Android opens a dialog on demand; iOS keeps its compact control on screen once there is a value.
  const showPicker = Platform.OS === "ios" ? Boolean(value) : open;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {Platform.OS !== "ios" || !value ? (
          <Button
            accessibilityLabel={label}
            onPress={() => {
              if (!value) onChange(fromPickerDate(new Date(), mode));
              setOpen(true);
            }}
            size="sm"
            variant="outline"
          >
            {value || t(mode === "date" ? "events.form.chooseDate" : "events.form.chooseTime")}
          </Button>
        ) : null}
        {showPicker ? (
          <DateTimePicker
            display={Platform.OS === "ios" ? "compact" : "default"}
            mode={mode}
            onDismiss={() => setOpen(false)}
            onValueChange={(_, date) => {
              setOpen(false);
              onChange(fromPickerDate(date, mode));
            }}
            value={toPickerDate(value, mode)}
          />
        ) : null}
        {optional && value ? (
          <Button
            accessibilityLabel={`${t("events.form.clear")} ${label}`}
            onPress={() => onChange("")}
            size="sm"
            variant="ghost"
          >
            {t("events.form.clear")}
          </Button>
        ) : null}
      </View>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  field: { gap: theme.spacing[1] },
  label: { ...theme.typography.label, color: theme.colors.text.secondary },
  row: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: theme.spacing[2] },
}));
