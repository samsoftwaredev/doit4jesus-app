import { useEffect } from "react";
import { Text, View } from "react-native";

import { useTranslation } from "react-i18next";

import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

/** Fixed target: the page never forwards to a caller-supplied address. */
const APP_DEEP_LINK = "doit4jesus://";

/** Hands the OAuth result from the web domain back to the native app so its auth sheet can close. */
export default function AuthCallbackScreen() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.location.replace(`${APP_DEEP_LINK}${window.location.search}${window.location.hash}`);
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.message}>{t("auth.returningToApp")}</Text>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  container: {
    alignItems: "center",
    backgroundColor: theme.colors.background.primary,
    flex: 1,
    justifyContent: "center",
    padding: theme.spacing[6],
  },
  message: {
    ...theme.typography.body,
    color: theme.colors.text.primary,
    textAlign: "center",
  },
}));
