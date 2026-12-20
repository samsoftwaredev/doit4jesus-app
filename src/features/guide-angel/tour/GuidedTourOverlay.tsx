import type { ComponentRef } from "react";
import Feather from "@expo/vector-icons/Feather";
import { useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import { useTranslation } from "react-i18next";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { getTabBarGeometry, type Rect } from "@/components/navigation/tab-geometry";
import { IconButton } from "@/components/IconButton";
import { Button } from "@/components/ui";
import { useAppTheme } from "@/theme/AppThemeProvider";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";

import { GuideAngel } from "../GuideAngel";
import { useTourInternals } from "./TourContext";
import { computeDimRects, inflateRect, TOUR_GUTTER, type Size } from "./tour-geometry";
import { TOUR_STEPS } from "./tour-steps";

const SPOTLIGHT_PADDING = 6;
const RING_PADDING = 4;
const GUIDE_MAX_WIDTH = 360;
const ANGEL_SIZE = 112;
const REMEASURE_MS = 450;

/** Hosts the guided tour above the tab navigator; renders nothing while the tour is closed. */
export function GuidedTourOverlay() {
  const { stepIndex } = useTourInternals();
  if (stepIndex === null) return null;
  return <ActiveTour stepIndex={stepIndex} />;
}

/** One running tour: opens each tab, spotlights its main section, and rings the tab, with Gabi docked at the bottom. */
function ActiveTour({ stepIndex }: { stepIndex: number }) {
  const { finish, measureTarget, next, previous, tabBarSpec } = useTourInternals();
  const styles = useThemedStyles(styleSheet);
  const { i18n, t } = useTranslation();
  const { textScale, theme } = useAppTheme();
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const reduceMotion = useReducedMotion();
  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const [screen, setScreen] = useState<Size>({ height: 0, width: 0 });
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [windowSpotlight, setWindowSpotlight] = useState<Rect | null>(null);
  const [messageSize, setMessageSize] = useState({ height: 0, key: "" });

  const handleRootLayout = useCallback((event: LayoutChangeEvent) => {
    const { height, width } = event.nativeEvent.layout;
    setScreen({ height, width });
    rootRef.current?.measureInWindow?.((x, y) => setOrigin({ x, y }));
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

  // The card is anchored to the bottom, above the tab bar, so it stays in the same place on every step.
  const isRail = Boolean(tabBarSpec?.isDesktop);
  const leftLimit = isRail && tabBar ? tabBar.bar.width : 0;
  const guideWidth = Math.max(Math.min(screen.width - leftLimit - TOUR_GUTTER * 2, GUIDE_MAX_WIDTH), 0);
  const guideLeft = leftLimit + Math.max((screen.width - leftLimit - guideWidth) / 2, 0);
  const guideBottom = tabBar && !isRail ? screen.height - tabBar.bar.y + TOUR_GUTTER / 2 : TOUR_GUTTER;

  // The message area is as tall as the longest message, so the card never grows or shrinks between steps.
  const messageKey = `${guideWidth}-${i18n.language}-${textScale}`;
  const handleMessageLayout = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    setMessageSize((current) => {
      if (current.key !== messageKey) return { height, key: messageKey };
      return height > current.height ? { height, key: messageKey } : current;
    });
  };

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

      <View
        pointerEvents="box-none"
        style={[
          styles.guide,
          { bottom: guideBottom, left: guideLeft, opacity: screen.width > 0 ? 1 : 0, width: guideWidth },
        ]}
        testID="guided-tour-guide"
      >
        <View style={styles.angel}>
          <GuideAngel pose={step.pose} size={ANGEL_SIZE} />
        </View>
        <View style={styles.bubble}>
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {/* The placeholder keeps the title row the same height on the last step, which has no close button. */}
            {isLast ? (
              <View style={styles.closeSpace} />
            ) : (
              <IconButton accessibilityLabel={t("guide.skip")} onPress={finish} style={styles.close}>
                <Feather accessible={false} color={theme.colors.icon.primary} name="x" size={theme.sizes.iconMedium} />
              </IconButton>
            )}
          </View>
          <View style={{ minHeight: messageSize.key === messageKey ? messageSize.height : undefined }}>
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              pointerEvents="none"
              style={styles.messageSizer}
            >
              {TOUR_STEPS.map((tourStep) => (
                <Text
                  key={`${messageKey}-${tourStep.key}`}
                  onLayout={handleMessageLayout}
                  style={[styles.message, styles.messageSample]}
                >
                  {t(`guide.tour.${tourStep.key}.message`)}
                </Text>
              ))}
            </View>
            <Text accessibilityLiveRegion="polite" style={styles.message}>
              {t(`guide.tour.${step.key}.message`)}
            </Text>
          </View>
          <View
            accessibilityLabel={t("common.stepProgress", { step: stepIndex + 1, total: TOUR_STEPS.length })}
            accessible
            style={styles.dots}
          >
            {TOUR_STEPS.map((tourStep, index) => (
              <View key={tourStep.key} style={[styles.dot, index === stepIndex && styles.dotActive]} />
            ))}
          </View>
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button disabled={stepIndex === 0} fullWidth onPress={previous} variant="outline">
                {t("guide.previous")}
              </Button>
            </View>
            <View style={styles.action}>
              <Button fullWidth onPress={isLast ? finish : next}>
                {isLast ? t("guide.done") : t("guide.next")}
              </Button>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  action: { flex: 1 },
  actions: { flexDirection: "row", gap: theme.spacing[2] },
  angel: { alignSelf: "flex-start", marginBottom: -theme.spacing[5], zIndex: 2 },
  bubble: {
    backgroundColor: theme.colors.surface.primary,
    borderColor: theme.colors.gold.strong,
    borderRadius: theme.radii.xl,
    borderWidth: theme.borderWidths.thin,
    gap: theme.spacing[2],
    padding: theme.spacing[4],
  },
  // Clears the floating music handle, which overlaps the right edge of the card on small phones.
  close: { marginRight: theme.spacing[3] },
  closeSpace: { height: theme.sizes.touchTarget },
  dim: { backgroundColor: theme.colors.background.overlay, position: "absolute" },
  dot: { backgroundColor: theme.colors.border.default, borderRadius: theme.radii.pill, height: 8, width: 8 },
  dotActive: { backgroundColor: theme.rosary.colors.goldBright, transform: [{ scale: 1.25 }] },
  dots: { flexDirection: "row", gap: theme.spacing[2], justifyContent: "center" },
  guide: { position: "absolute" },
  message: { ...theme.typography.body, color: theme.colors.text.secondary },
  messageSample: { left: 0, position: "absolute", right: 0, top: 0 },
  messageSizer: { left: 0, opacity: 0, position: "absolute", right: 0, top: 0 },
  ring: {
    borderColor: theme.rosary.colors.goldBright,
    borderRadius: theme.radii.xl,
    borderWidth: 3,
    position: "absolute",
  },
  spotlight: {
    borderColor: theme.rosary.colors.goldBright,
    borderRadius: theme.radii.xl,
    borderWidth: 2,
    position: "absolute",
  },
  title: { ...theme.typography.heading3, color: theme.colors.text.primary, flex: 1 },
  titleRow: { alignItems: "center", flexDirection: "row", gap: theme.spacing[2] },
}));
