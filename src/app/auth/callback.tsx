import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useAuth } from "@/features/auth";
import { clearWebOAuthFlag, isWebOAuthPending } from "@/features/auth/oauth-popup";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

/** Fixed target: the page never forwards to a caller-supplied address. */
const APP_DEEP_LINK = "doit4jesus://";

/**
 * Finishes Google sign-in on the web domain. A tab opened by the web app signs in and closes itself;
 * otherwise (native auth sheet) the result is handed to the app's deep link, which ends the sheet.
 */
export default function AuthCallbackScreen() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const [isWebTab] = useState(isWebOAuthPending);

  useEffect(() => {
    if (typeof window === "undefined" || isWebTab) return;
    window.location.replace(`${APP_DEEP_LINK}${window.location.search}${window.location.hash}`);
  }, [isWebTab]);

  useEffect(() => {
    if (!isWebTab || !session) return;
    clearWebOAuthFlag();
    window.close();
    // window.close() is ignored for tabs the user opened themselves; continue in the app instead.
    const timer = setTimeout(() => router.replace("/"), 300);
    return () => clearTimeout(timer);
  }, [isWebTab, router, session]);

  return (
    <View style={styles.container}>
      <Text style={styles.message}>{t(isWebTab ? "auth.signedInClosing" : "auth.returningToApp")}</Text>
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
