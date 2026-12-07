import { useAssets } from "expo-asset";
import { Suspense, useEffect } from "react";
import { StyleSheet } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { logDevelopmentError } from "@/lib/development-logger";

import { Canvas } from "../../church-globe-renderer";
import { ChurchGlobeErrorBoundary } from "../ChurchGlobeErrorBoundary";
import { EarthGlobeScene } from "../EarthGlobeScene";

export const CHURCH_GLOBE_ROTATION_DURATION_MS = 16_000;
const EARTH_TEXTURE_ASSET = require("../../../../../assets/images/churches/earth-blue-marble.jpg") as number;

export type EarthGlobeBackdropProps = {
  /** Stops the render loop, for example while the screen holding the globe is not focused. */
  paused?: boolean;
};

/** Records an optional 3D failure while leaving the content above the globe usable. */
function handleGlobeError(error: Error): void {
  logDevelopmentError("rendering the Earth globe", error);
}

/** Fills its parent with the decorative spinning Earth; it stays still for reduced motion. */
export function EarthGlobeBackdrop({ paused = false }: EarthGlobeBackdropProps) {
  const reduceMotion = useReducedMotion();
  const [assets, assetError] = useAssets(EARTH_TEXTURE_ASSET);
  const textureUri = assets?.[0]?.localUri ?? assets?.[0]?.uri;
  const isStill = reduceMotion || paused;

  useEffect(
    /** Reports a bundled texture failure without replacing the globe with a two-dimensional visual. */
    function reportAssetLoadFailure() {
      if (assetError) handleGlobeError(assetError);
    },
    [assetError],
  );

  if (!textureUri) return null;

  return (
    <ChurchGlobeErrorBoundary fallback={null} onError={handleGlobeError}>
      <Canvas
        camera={{ far: 100, fov: 44, near: 0.1, position: [0, 0, 3.25] }}
        frameloop={isStill ? "demand" : "always"}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        style={styles.canvas}
      >
        <Suspense fallback={null}>
          <EarthGlobeScene
            reduceMotion={isStill}
            rotationDurationMs={CHURCH_GLOBE_ROTATION_DURATION_MS}
            textureUri={textureUri}
          />
        </Suspense>
      </Canvas>
    </ChurchGlobeErrorBoundary>
  );
}

const styles = StyleSheet.create({ canvas: { height: "100%", width: "100%" } });
