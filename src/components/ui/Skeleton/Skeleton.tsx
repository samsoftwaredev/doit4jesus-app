import { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from "react-native";

export type SkeletonProps = {
  /** Accessible name announced while content loads. Omit when a parent already labels the group. */
  accessibilityLabel?: string;
  height?: DimensionValue;
  /** Corner radius; defaults to a soft rounded rectangle. Use a large value for circles. */
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  width?: DimensionValue;
};

const PULSE_MS = 900;

/** Neutral gray that stays visible on both the dark and light card surfaces. */
const SKELETON_COLOR = "rgba(148, 163, 184, 0.32)";

/** Pulsing gray placeholder shown in place of content while an async request is pending. */
export function Skeleton({ accessibilityLabel, height, radius = 8, style, testID, width }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let cancelled = false;
    let loop: Animated.CompositeAnimation | null = null;
    const start = () => {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, {
            duration: PULSE_MS,
            easing: Easing.inOut(Easing.ease),
            toValue: 0.45,
            useNativeDriver: Platform.OS !== "web",
          }),
          Animated.timing(opacity, {
            duration: PULSE_MS,
            easing: Easing.inOut(Easing.ease),
            toValue: 1,
            useNativeDriver: Platform.OS !== "web",
          }),
        ]),
      );
      loop.start();
    };
    // Reduced motion keeps a static gray box instead of a flashing one.
    void Promise.resolve(AccessibilityInfo.isReduceMotionEnabled?.())
      .catch(() => false)
      .then((reduceMotion) => {
        if (!cancelled && !reduceMotion) start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      accessibilityLabel={accessibilityLabel}
      accessible={accessibilityLabel ? true : undefined}
      importantForAccessibility={accessibilityLabel ? "yes" : "no-hide-descendants"}
      style={[{ backgroundColor: SKELETON_COLOR, borderRadius: radius, height, opacity, width }, style]}
      testID={testID}
    />
  );
}

export type SkeletonLinesProps = {
  count?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
};

/** A short stack of text-line placeholders; the last line is shorter like a paragraph ending. */
export function SkeletonLines({ count = 3, gap = 8, style }: SkeletonLinesProps) {
  return (
    <View style={[{ gap, width: "100%" }, style]}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton height={14} key={index} width={index === count - 1 && count > 1 ? "60%" : "100%"} />
      ))}
    </View>
  );
}
