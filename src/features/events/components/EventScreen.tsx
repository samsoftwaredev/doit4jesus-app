import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { PageHeader } from "@/components";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

/** Shared frame for the event routes: back header over a scrolling column. */
export function EventScreen({ children, title }: { children: ReactNode; title: string }) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <PageHeader
            backAccessibilityLabel={t("common.back")}
            description={t("events.title")}
            onBack={() => (router.canGoBack() ? router.back() : router.replace("/community" as never))}
            title={title}
            variant="compact"
          />
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  content: { alignSelf: "center", gap: theme.spacing[3], maxWidth: 720, padding: theme.spacing[4], width: "100%" },
  fill: { flex: 1 },
  safeArea: { backgroundColor: theme.colors.background.primary, flex: 1 },
}));
