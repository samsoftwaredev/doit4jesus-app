import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { EarthGlobeBackdrop } from "../EarthGlobeBackdrop";

export { CHURCH_GLOBE_ROTATION_DURATION_MS } from "../EarthGlobeBackdrop";

/** Displays a full-panel 3D Earth while discovery is waiting for a submitted ZIP search. */
export function ChurchDiscoveryGlobe() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();

  return (
    <View
      accessibilityLabel={t("churches.search.globeLabel")}
      accessibilityRole="image"
      accessible
      pointerEvents="none"
      style={styles.background}
    >
      <View accessible={false} pointerEvents="none" style={styles.canvasLayer}>
        <EarthGlobeBackdrop />
      </View>
      <Text style={styles.prompt}>{t("churches.search.globePrompt")}</Text>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  background: {
    alignItems: "center",
    backgroundColor: theme.colors.background.secondary,
    height: "100%",
    overflow: "hidden",
    position: "relative",
    width: "100%",
  },
  canvasLayer: { bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  prompt: {
    ...theme.typography.body,
    bottom: theme.spacing[6],
    color: theme.colors.text.secondary,
    left: theme.spacing[6],
    maxWidth: 360,
    position: "absolute",
    right: theme.spacing[6],
    textAlign: "center",
  },
}));
