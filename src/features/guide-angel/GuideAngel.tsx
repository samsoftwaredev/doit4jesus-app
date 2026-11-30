import { Suspense } from "react";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "react-native-reanimated";

import { Canvas } from "@/features/churches/church-globe-renderer";
import { ChurchGlobeErrorBoundary } from "@/features/churches/components/ChurchGlobeErrorBoundary";
import { logDevelopmentError } from "@/lib/development-logger";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import type { GuidePose } from "./angel-animation";
import { GabiAngelScene } from "./GabiAngelScene";

export type GuideAngelProps = {
  pose?: GuidePose;
  /** Square size of the 3D viewport in dp. */
  size?: number;
};

/** Records a failed 3D render; the static fallback keeps the guidance text usable. */
function handleAngelError(error: Error): void {
  logDevelopmentError("rendering the guide angel", error);
}

/** Gabi, the cheerful 3D guide angel. Falls back to a static badge when WebGL is unavailable. */
export function GuideAngel({ pose = "rest", size = 160 }: GuideAngelProps) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();

  return (
    <View
      accessibilityLabel={t("guide.label", { name: t("guide.name") })}
      accessibilityRole="image"
      accessible
      pointerEvents="none"
      style={{ height: size, width: size }}
      testID="guide-angel"
    >
      <ChurchGlobeErrorBoundary
        fallback={
          <View style={styles.fallback} testID="guide-angel-fallback">
            <Text accessible={false} style={styles.fallbackGlyph}>
              😇
            </Text>
          </View>
        }
        onError={handleAngelError}
      >
        <Canvas
          camera={{ far: 50, fov: 35, near: 0.1, position: [0, 0, 6.4] }}
          frameloop={reduceMotion ? "demand" : "always"}
          gl={{ alpha: true, antialias: true, powerPreference: "default" }}
          style={styles.canvas}
        >
          <Suspense fallback={null}>
            <GabiAngelScene pose={pose} reduceMotion={reduceMotion} />
          </Suspense>
        </Canvas>
      </ChurchGlobeErrorBoundary>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  canvas: { height: "100%", width: "100%" },
  fallback: { alignItems: "center", flex: 1, justifyContent: "center" },
  fallbackGlyph: { fontSize: 72, lineHeight: theme.spacing[20] },
}));
