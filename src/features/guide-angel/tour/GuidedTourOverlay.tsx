import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { useTranslation } from "react-i18next";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { getTabBarGeometry, type Rect } from "@/components/navigation/tab-geometry";
import { Button } from "@/components/ui";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { GuideAngel } from "../GuideAngel";
import { useTourInternals } from "./TourContext";
import { computeDimRects, inflateRect, placeGuide, TOUR_GUTTER, type Size } from "./tour-geometry";
import { TOUR_STEPS } from "./tour-steps";

const SPOTLIGHT_PADDING = 6;
const RING_PADDING = 4;
const GUIDE_MAX_WIDTH = 360;
const ANGEL_SIZE = 112;
const FLIGHT_MS = 650;
const REMEASURE_MS = 450;
const FALLBACK_GUIDE_HEIGHT = 300;

/** Hosts the guided tour above the tab navigator; renders nothing while the tour is closed. */
export function GuidedTourOverlay() {
  const { stepIndex } = useTourInternals();
  if (stepIndex === null) return null;
  return <ActiveTour stepIndex={stepIndex} />;
}

/** One running tour: opens each tab, spotlights its main section, rings the tab, and flies Gabi beside it. */
function ActiveTour({ stepIndex }: { stepIndex: number }) {
  const { finish, measureTarget, next, tabBarSpec } = useTourInternals();
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const reduceMotion = useReducedMotion();
  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const rootRef = useRef<View>(null);
  const [screen, setScreen] = useState<Size>({ height: 0, width: 0 });
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [windowSpotlight, setWindowSpotlight] = useState<Rect | null>(null);
  const [guideSize, setGuideSize] = useState<Size | null>(null);
  const [isPlaced, setIsPlaced] = useState(false);

  const handleRootLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    setScreen({ height, width });
    rootRef.current?.measureInWindow?.((x, y) => setOrigin({ x, y }));
  }, []);

  const handleGuideLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    setGuideSize((current) => (current?.height === height && current.width === width ? current : { height, width }));
  }, []);

  useEffect(
    /** Opens the step's tab, then finds its section; measures again once content has settled. */
    function openStepAndFindSection() {
      let active = true;
      setWindowSpotlight(null);
      routerRef.current.navigate(step.route as Href);
      const targetId = step.targetId;
      if (!targetId) return;

      void measureTarget(targetId).then((rect) => {
        if (active) setWindowSpotlight(rect);
      });
      const remeasure = setTimeout(() => {
        void measureTarget(targetId).then((rect) => {
          if (active && rect) setWindowSpotlight(rect);
        });
      }, REMEASURE_MS);

      return () => {
        active = false;
        clearTimeout(remeasure);
      };
    },
    [measureTarget, step],
  );

  const tabBar = useMemo(
    () => (tabBarSpec && screen.width > 0 ? getTabBarGeometry(tabBarSpec, screen) : null),
    [screen, tabBarSpec],
  );
  const showsTab = step.tabIndex !== null && tabBar !== null;
  const ringRect =
    showsTab && step.tabIndex !== null ? inflateRect(tabBar.slots[step.tabIndex], RING_PADDING, screen) : null;

  const spotlight = useMemo(() => {
    if (!windowSpotlight || screen.width === 0) return null;
    const local = { ...windowSpotlight, x: windowSpotlight.x - origin.x, y: windowSpotlight.y - origin.y };
    const isOnScreen = local.y < screen.height && local.y + local.height > 0 && local.x < screen.width;
    return isOnScreen ? inflateRect(local, SPOTLIGHT_PADDING, screen) : null;
  }, [origin, screen, windowSpotlight]);

  const dimRects = useMemo(() => {
    const holes: Rect[] = [];
    if (spotlight) holes.push(spotlight);
    if (showsTab && tabBar) holes.push(tabBar.bar);
    return computeDimRects(screen, holes);
  }, [screen, showsTab, spotlight, tabBar]);

  const isRail = Boolean(showsTab && tabBarSpec?.isDesktop);
  const leftLimit = isRail && tabBar ? tabBar.bar.width : 0;
  const guideWidth = Math.max(Math.min(screen.width - leftLimit - TOUR_GUTTER * 2, GUIDE_MAX_WIDTH), 0);
  const bottomLimit = showsTab && tabBar && !isRail ? tabBar.bar.y : screen.height;
  const placement = useMemo(
    () =>
      placeGuide({
        bottomLimit,
        guide: { height: guideSize?.height ?? FALLBACK_GUIDE_HEIGHT, width: guideWidth },
        leftLimit,
        screen,
        spotlight,
      }),
    [bottomLimit, guideSize?.height, guideWidth, leftLimit, screen, spotlight],
  );

  // Gabi flies to each new spot; with reduced motion he simply appears there.
  const guideX = useSharedValue(0);
  const guideY = useSharedValue(0);
  useEffect(
    function flyToPlacement() {
      if (screen.width === 0) return;
      if (reduceMotion || !isPlaced) {
        guideX.value = placement.x;
        guideY.value = placement.y;
        setIsPlaced(true);
        return;
      }
      const flight = { duration: FLIGHT_MS, easing: Easing.out(Easing.cubic) };
      guideX.value = withTiming(placement.x, flight);
      guideY.value = withTiming(placement.y, flight);
    },
    [guideX, guideY, isPlaced, placement.x, placement.y, reduceMotion, screen.width],
  );
  const guideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: guideX.value }, { translateY: guideY.value }],
  }));

  const pulse = useSharedValue(1);
  useEffect(
    function pulseTabRing() {
      if (reduceMotion || !ringRect) {
        pulse.value = 1;
        return;
      }
      pulse.value = withRepeat(withSequence(withTiming(1.07, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
      return () => cancelAnimation(pulse);
    },
    // The ring's presence, not its exact rectangle, decides whether it pulses.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [Boolean(ringRect), reduceMotion, pulse],
  );
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const title = t(`guide.tour.${step.key}.title`);

  return (
    <View
      accessibilityViewIsModal
      collapsable={false}
      onLayout={handleRootLayout}
      pointerEvents="box-none"
      ref={rootRef}
      style={StyleSheet.absoluteFill}
      testID="guided-tour"
    >
      {/* Swallows touches so the app underneath can't be used while Gabi is talking. */}
      <Pressable accessible={false} style={StyleSheet.absoluteFill} />
      {dimRects.map((rect, index) => (
        <View
          key={index}
          pointerEvents="none"
          style={[styles.dim, { height: rect.height, left: rect.x, top: rect.y, width: rect.width }]}
        />
      ))}
      {spotlight ? (
        <View
          pointerEvents="none"
          style={[
            styles.spotlight,
            { height: spotlight.height, left: spotlight.x, top: spotlight.y, width: spotlight.width },
          ]}
          testID="guided-tour-spotlight"
        />
      ) : null}
      {ringRect ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            { height: ringRect.height, left: ringRect.x, top: ringRect.y, width: ringRect.width },
            ringStyle,
          ]}
          testID="guided-tour-tab-ring"
        />
      ) : null}

      <Animated.View
        onLayout={handleGuideLayout}
        pointerEvents="box-none"
        style={[styles.guide, { opacity: isPlaced ? 1 : 0, width: guideWidth }, guideStyle]}
        testID="guided-tour-guide"
      >
        <View style={styles.angel}>
          <GuideAngel pose={step.pose} size={ANGEL_SIZE} />
        </View>
        <View style={styles.bubble}>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text accessibilityLiveRegion="polite" style={styles.message}>
            {t(`guide.tour.${step.key}.message`)}
          </Text>
          <View
            accessibilityLabel={t("common.stepProgress", { step: stepIndex + 1, total: TOUR_STEPS.length })}
            accessible
            style={styles.dots}
          >
            {TOUR_STEPS.map((tourStep, index) => (
              <View key={tourStep.key} style={[styles.dot, index === stepIndex && styles.dotActive]} />
            ))}
          </View>
          <Button fullWidth onPress={isLast ? finish : next}>
            {isLast ? t("guide.done") : t("guide.next")}
          </Button>
          {isLast ? null : (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={finish} style={styles.skip}>
              <Text style={styles.skipText}>{t("guide.skip")}</Text>
            </Pressable>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  angel: { alignSelf: "flex-start", marginBottom: -theme.spacing[5], zIndex: 2 },
  bubble: {
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.gold.strong,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    gap: theme.spacing[2],
    padding: theme.spacing[4],
  },
  dim: { backgroundColor: theme.colors.background.overlay, position: "absolute" },
  dot: { backgroundColor: theme.colors.border.default, borderRadius: theme.radii.pill, height: 8, width: 8 },
  dotActive: { backgroundColor: theme.rosary.colors.goldBright, transform: [{ scale: 1.25 }] },
  dots: { flexDirection: "row", gap: theme.spacing[2], justifyContent: "center" },
  guide: { left: 0, position: "absolute", top: 0 },
  message: { ...theme.typography.body, color: theme.colors.text.secondary },
  ring: {
    borderColor: theme.rosary.colors.goldBright,
    borderRadius: theme.radii.xl,
    borderWidth: 3,
    position: "absolute",
  },
  skip: { alignItems: "center", justifyContent: "center", minHeight: theme.sizes.touchTarget },
  skipText: { ...theme.typography.label, color: theme.colors.text.muted },
  spotlight: {
    borderColor: theme.rosary.colors.goldBright,
    borderRadius: theme.radii.xl,
    borderWidth: 2,
    position: "absolute",
  },
  title: { ...theme.typography.heading3, color: theme.colors.text.primary },
}));
