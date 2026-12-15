import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

export type ZipCodeDialogProps = {
  isSaving: boolean;
  onDismiss: () => void;
  /** Saves or, with null, removes the ZIP. Resolves false when it could not be saved. */
  onSave: (postalCode: string | null) => Promise<boolean>;
  value: string | null;
  visible: boolean;
};

/** Adds, changes, or removes the saved home ZIP code. */
export function ZipCodeDialog({ isSaving, onDismiss, onSave, value, visible }: ZipCodeDialogProps) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const [postalCode, setPostalCode] = useState(value ?? "");
  const [failed, setFailed] = useState(false);
  const canSave = /^\d{5}$/.test(postalCode) && postalCode !== value;

  useEffect(() => {
    if (!visible) return;
    setPostalCode(value ?? "");
    setFailed(false);
  }, [value, visible]);

  async function save(next: string | null): Promise<void> {
    setFailed(false);
    if (await onSave(next)) onDismiss();
    else setFailed(true);
  }

  return (
    <Modal animationType="fade" onRequestClose={onDismiss} transparent visible={visible}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>
            {t("profile.zipCode.title")}
          </Text>
          <Text style={styles.copy}>{t("profile.zipCode.description")}</Text>
          <TextInput
            accessibilityLabel={t("profile.zipCode.label")}
            autoFocus
            keyboardType="number-pad"
            maxLength={5}
            onChangeText={(text) => setPostalCode(text.replace(/\D/g, ""))}
            placeholder={t("profile.zipCode.placeholder")}
            placeholderTextColor={theme.colors.text.subtle}
            style={styles.input}
            value={postalCode}
          />
          {failed ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {t("profile.zipCode.error")}
            </Text>
          ) : null}
          <View style={styles.actions}>
            {value ? (
              <Button disabled={isSaving} onPress={() => void save(null)} size="sm" variant="ghost">
                {t("profile.zipCode.remove")}
              </Button>
            ) : null}
            <Button disabled={isSaving} onPress={onDismiss} size="sm" variant="ghost">
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!canSave || isSaving}
              loading={isSaving}
              onPress={() => void save(postalCode)}
              size="sm"
              variant="warning"
            >
              {t("common.save")}
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing[2],
    justifyContent: "flex-end",
    marginTop: theme.spacing[4],
  },
  backdrop: {
    alignItems: "center",
    backgroundColor: theme.colors.background.overlay,
    flex: 1,
    justifyContent: "center",
    padding: theme.spacing[4],
  },
  copy: { ...theme.typography.bodySmall, color: theme.colors.text.muted, marginTop: theme.spacing[1] },
  dialog: {
    backgroundColor: theme.colors.surface.tertiary,
    borderColor: theme.colors.border.strong,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    maxWidth: 560,
    padding: theme.spacing[5],
    width: "100%",
  },
  error: { ...theme.typography.bodySmall, color: theme.colors.text.danger, marginTop: theme.spacing[2] },
  input: {
    ...theme.typography.body,
    backgroundColor: theme.colors.background.deep,
    borderColor: theme.colors.border.interactive,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.thin,
    color: theme.colors.text.primary,
    marginTop: theme.spacing[4],
    minHeight: theme.sizes.inputHeight,
    paddingHorizontal: theme.spacing[3],
  },
  title: { ...theme.typography.heading3, color: theme.colors.text.primary },
}));
