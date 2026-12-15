import { useState } from "react";
import { Image, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { pickAndUploadEventPhoto } from "../events.photo";

/** The event's picture: pick from the photo library, preview, replace or remove. */
export function PhotoField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function pick(): Promise<void> {
    setUploading(true);
    setFailed(false);
    try {
      const url = await pickAndUploadEventPhoto();
      if (url) onChange(url);
    } catch (error) {
      logDevelopmentError("uploading an event photo", error);
      setFailed(true);
    } finally {
      setUploading(false);
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{t("events.form.photo")}</Text>
      {value ? (
        <Image accessibilityIgnoresInvertColors accessible={false} source={{ uri: value }} style={styles.image} />
      ) : null}
      <View style={styles.row}>
        <Button loading={uploading} onPress={() => void pick()} size="sm" variant="outline">
          {t(value ? "events.form.changePhoto" : "events.form.addPhoto")}
        </Button>
        {value ? (
          <Button onPress={() => onChange("")} size="sm" variant="ghost">
            {t("events.form.clear")}
          </Button>
        ) : null}
      </View>
      {failed ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {t("events.form.photoFailed")}
        </Text>
      ) : null}
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  error: { ...theme.typography.bodySmall, color: theme.colors.text.danger },
  field: { gap: theme.spacing[1] },
  image: { aspectRatio: 16 / 9, borderRadius: theme.radii.md, width: "100%" },
  label: { ...theme.typography.label, color: theme.colors.text.secondary },
  row: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing[2] },
}));
