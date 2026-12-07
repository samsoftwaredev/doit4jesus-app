import Feather from "@expo/vector-icons/Feather";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { FlatList, type ListRenderItemInfo, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { SacredAtmosphere } from "@/components/ui";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useAppTheme } from "@/theme/AppThemeProvider";
import { createThemedStyles, useThemedStyles } from "@/theme/createThemedStyles";
import { theme } from "@/theme/tokens";

type LandingSlide = {
  descriptionKey?: string;
  highlightKey?: string;
  id: "difference" | "features" | "competition";
  bulletKeys?: readonly string[];
  labelKey?: string;
  titleKey: string;
};

const slides: readonly LandingSlide[] = [
  {
    id: "difference",
    labelKey: "landing.differenceLabel",
    titleKey: "landing.differenceTitle",
    bulletKeys: ["landing.difference1", "landing.difference2", "landing.difference3"],
    highlightKey: "landing.difference4",
  },
  {
    id: "features",
    labelKey: "landing.featuresLabel",
    titleKey: "landing.featuresTitle",
    descriptionKey: "landing.featuresDescription",
    bulletKeys: ["landing.feature1", "landing.feature2", "landing.feature3", "landing.feature4", "landing.feature5"],
  },
  {
    id: "competition",
    labelKey: "landing.competitionLabel",
    titleKey: "landing.competitionTitle",
  },
];

const competitionActions = [
  "landing.competition1",
  "landing.competition2",
  "landing.competition3",
  "landing.competition4",
];

/** Renders the public landing carousel with shared light and foreground dust. */
export default function LandingScreen() {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  const { colorScheme } = useAppTheme();
  const listRef = useRef<FlatList<LandingSlide>>(null);
  const router = useRouter();
  const { isDesktop, isLandscape, isTablet, width } = useResponsiveLayout();
  const [activeSlide, setActiveSlide] = useState(0);

  /** Opens the public login route from the landing screen. */
  function handleSignInPress(): void {
    router.push("/login");
  }

  const goToSlide = useCallback(
    (index: number) => {
      const nextSlide = Math.max(0, Math.min(index, slides.length - 1));
      listRef.current?.scrollToOffset({ animated: true, offset: nextSlide * width });
      setActiveSlide(nextSlide);
    },
    [width],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<LandingSlide>) => (
      <LandingSlideContent
        useWideLayout={isDesktop || (isTablet && isLandscape)}
        onStartJourney={() => router.push("/sign-up")}
        slide={item}
        width={width}
      />
    ),
    [isDesktop, isLandscape, isTablet, router, width],
  );

  const backgroundSource = isDesktop
    ? require("../../assets/images/backgrounds/cathedralDesktop.png")
    : isTablet
      ? require("../../assets/images/backgrounds/cathedralTablet.png")
      : require("../../assets/images/backgrounds/cathedraMobile.png");

  return (
    <View style={styles.page}>
      <Image
        accessible={false}
        contentFit="cover"
        pointerEvents="none"
        source={backgroundSource}
        style={styles.backgroundImage}
      />
      <LinearGradient colors={theme.colors.gradients.landing} pointerEvents="none" style={styles.backgroundOverlay} />
      <SacredAtmosphere />

      <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
        <View style={styles.topBar}>
          <Image
            accessibilityLabel="Do It for Jesus"
            accessibilityRole="image"
            accessible
            contentFit="contain"
            source={
              colorScheme === "light"
                ? require("../../assets/svgs/blackCompanyLogo.svg")
                : require("../../assets/svgs/whiteCompanyLogo.svg")
            }
            style={styles.brandLogo}
          />
          <Pressable
            accessibilityLabel={t("landing.signIn")}
            accessibilityRole="button"
            hitSlop={theme.spacing[2]}
            onPress={handleSignInPress}
            style={({ pressed }) => [styles.signInButton, pressed && styles.pressed]}
          >
            <Text style={styles.signIn}>{t("landing.signIn")}</Text>
          </Pressable>
        </View>

        <FlatList
          data={slides}
          decelerationRate="fast"
          directionalLockEnabled
          getItemLayout={(_, index) => ({ index, length: width, offset: width * index })}
          horizontal
          key={`landing-carousel-${width}`}
          keyExtractor={(item) => item.id}
          onMomentumScrollEnd={(event) => {
            setActiveSlide(Math.round(event.nativeEvent.contentOffset.x / width));
          }}
          pagingEnabled
          ref={listRef}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          style={styles.carousel}
        />

        <View style={styles.controls}>
          <Pressable
            accessibilityLabel={t("landing.previous")}
            accessibilityRole="button"
            accessibilityState={{ disabled: activeSlide === 0 }}
            disabled={activeSlide === 0}
            hitSlop={theme.spacing[2]}
            onPress={() => goToSlide(activeSlide - 1)}
            style={({ pressed }) => [
              styles.arrowButton,
              activeSlide === 0 && styles.arrowButtonDisabled,
              pressed && activeSlide > 0 && styles.pressed,
            ]}
          >
            <Feather
              accessible={false}
              color={theme.colors.text.primary}
              name="chevron-left"
              size={theme.sizes.iconMedium}
            />
          </Pressable>

          <View
            accessibilityLabel={t("landing.screenProgress", { screen: activeSlide + 1, total: slides.length })}
            accessible
            style={styles.pagination}
          >
            {slides.map((slide, index) => (
              <View
                accessibilityElementsHidden
                key={slide.id}
                style={[styles.dot, index === activeSlide && styles.activeDot]}
              />
            ))}
          </View>

          <Pressable
            accessibilityLabel={t("landing.next")}
            accessibilityRole="button"
            accessibilityState={{ disabled: activeSlide === slides.length - 1 }}
            disabled={activeSlide === slides.length - 1}
            hitSlop={theme.spacing[2]}
            onPress={() => goToSlide(activeSlide + 1)}
            style={({ pressed }) => [
              styles.arrowButton,
              activeSlide === slides.length - 1 && styles.arrowButtonDisabled,
              pressed && activeSlide < slides.length - 1 && styles.pressed,
            ]}
          >
            <Feather
              accessible={false}
              color={theme.colors.text.primary}
              name="chevron-right"
              size={theme.sizes.iconMedium}
            />
          </Pressable>
        </View>
      </SafeAreaView>
      <SacredAtmosphere layer="foregroundDust" testID="landing-atmosphere-foreground" />
    </View>
  );
}

/** Renders one vertically scrollable landing page and reflows its art beside copy when space permits. */
function LandingSlideContent({
  onStartJourney,
  slide,
  useWideLayout,
  width,
}: {
  onStartJourney: () => void;
  slide: LandingSlide;
  useWideLayout: boolean;
  width: number;
}) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  return (
    <ScrollView
      contentContainerStyle={[styles.slideContent, useWideLayout && styles.slideContentWide]}
      showsVerticalScrollIndicator={false}
      style={[styles.slide, { width }]}
    >
      <View style={[styles.copy, useWideLayout && styles.copyWide]}>
        {slide.labelKey ? (
          <Text style={[styles.eyebrow, useWideLayout && styles.textWide]}>{t(slide.labelKey)}</Text>
        ) : null}
        <Text accessibilityRole="header" style={[styles.title, useWideLayout && styles.textWide]}>
          {t(slide.titleKey)}
        </Text>
        {slide.descriptionKey ? (
          <Text style={[styles.description, useWideLayout && styles.textWide]}>{t(slide.descriptionKey)}</Text>
        ) : null}

        {slide.bulletKeys && slide.id !== "competition" ? <ActionList items={slide.bulletKeys} /> : null}
        {slide.highlightKey ? (
          <Text style={[styles.highlight, useWideLayout && styles.textWide]} testID="landing-difference-highlight">
            {t(slide.highlightKey)}
          </Text>
        ) : null}

        {slide.id === "competition" ? (
          <View style={styles.finalContent}>
            <ActionList items={competitionActions} />
            <Pressable
              accessibilityLabel={t("landing.startAction")}
              accessibilityRole="button"
              onPress={onStartJourney}
              style={({ pressed }) => [styles.startButton, pressed && styles.startButtonPressed]}
            >
              <Text style={styles.startButtonLabel}>{t("landing.start")}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

/** Displays short landing actions as readable, wrapping bullet rows. */
function ActionList({ items }: { items: readonly string[] }) {
  const styles = useThemedStyles(styleSheet);
  const { t } = useTranslation();
  return (
    <View style={styles.actionList}>
      {items.map((item) => (
        <View key={item} style={styles.actionRow}>
          <View style={styles.actionMarker} />
          <Text style={styles.actionText}>{t(item)}</Text>
        </View>
      ))}
    </View>
  );
}

const styleSheet = createThemedStyles((theme) => ({
  actionList: {
    alignItems: "flex-start",
    gap: theme.spacing[2],
    marginTop: theme.spacing[7],
  },
  actionMarker: {
    backgroundColor: theme.rosary.colors.goldBright,
    borderRadius: theme.radii.pill,
    height: theme.spacing[2],
    width: theme.spacing[2],
  },
  actionRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: theme.spacing[2],
  },
  actionText: {
    ...theme.typography.bodyLarge,
    color: theme.colors.text.primary,
    fontFamily: theme.fontFamilies.bodyMedium,
  },
  activeDot: {
    backgroundColor: theme.rosary.colors.goldBright,
    borderColor: theme.rosary.colors.goldBright,
    width: theme.spacing[6],
  },
  arrowButton: {
    alignItems: "center",
    backgroundColor: "rgba(7, 19, 29, 0.68)",
    borderColor: "rgba(241, 196, 106, 0.5)",
    borderRadius: theme.radii.pill,
    borderWidth: theme.borderWidths.thin,
    height: theme.sizes.touchTarget,
    justifyContent: "center",
    width: theme.sizes.touchTarget,
  },
  arrowButtonDisabled: { opacity: theme.opacity.disabled },
  backgroundImage: { ...StyleSheet.absoluteFill, opacity: 0.68 },
  backgroundOverlay: { ...StyleSheet.absoluteFill },
  brandLogo: { height: 36, width: 96 },
  carousel: { flex: 1 },
  controls: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing[5],
    paddingTop: theme.spacing[2],
  },
  copy: { alignItems: "center", maxWidth: 520, width: "100%" },
  copyWide: { alignItems: "flex-start", flex: 1, minWidth: 0 },
  description: {
    ...theme.typography.bodyLarge,
    color: theme.colors.text.secondary,
    marginTop: theme.spacing[4],
    maxWidth: 400,
    textAlign: "center",
  },
  dot: {
    backgroundColor: "rgba(255, 255, 255, 0.28)",
    borderColor: "rgba(255, 255, 255, 0.55)",
    borderRadius: theme.radii.pill,
    borderWidth: theme.borderWidths.hairline,
    height: theme.spacing[2],
    width: theme.spacing[2],
  },
  eyebrow: {
    ...theme.typography.label,
    color: theme.rosary.colors.goldBright,
    letterSpacing: theme.letterSpacing.widest,
    marginBottom: theme.spacing[2],
    textAlign: "center",
  },
  finalContent: { alignItems: "center", width: "100%" },
  highlight: {
    ...theme.typography.bodyLarge,
    color: theme.rosary.colors.goldBright,
    fontFamily: theme.fontFamilies.bodyMedium,
    marginTop: theme.spacing[6],
    maxWidth: 440,
    textAlign: "center",
  },
  page: { backgroundColor: theme.colors.background.deep, flex: 1, position: "relative" },
  pagination: { alignItems: "center", flexDirection: "row", gap: theme.spacing[2] },
  pressed: { opacity: theme.opacity.pressed, transform: [{ scale: 0.96 }] },
  safeArea: { flex: 1, position: "relative", zIndex: theme.zIndex.card },
  signIn: {
    ...theme.typography.label,
    color: theme.colors.text.primary,
  },
  signInButton: {
    alignItems: "center",
    height: theme.sizes.touchTarget,
    justifyContent: "center",
    paddingHorizontal: theme.spacing[2],
  },
  slide: { flex: 1 },
  slideContent: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "center",
    paddingBottom: theme.spacing[4],
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[4],
  },
  slideContentWide: {
    flexDirection: "row",
    gap: theme.spacing[12],
    paddingHorizontal: theme.spacing[10],
  },
  startButton: {
    alignItems: "center",
    backgroundColor: theme.rosary.colors.goldBright,
    borderColor: theme.colors.gold.primary,
    borderRadius: theme.radii.md,
    borderWidth: theme.borderWidths.medium,
    gap: theme.spacing[1.5],
    marginTop: theme.spacing[7],
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[3],
    width: "100%",
  },
  startButtonLabel: {
    ...theme.typography.label,
    color: theme.colors.text.inverse,
    letterSpacing: theme.letterSpacing.wider,
  },
  startButtonPressed: { opacity: theme.opacity.pressed, transform: [{ scale: 0.98 }] },
  title: {
    ...theme.typography.displayMedium,
    color: theme.colors.text.primary,
    fontFamily: theme.fontFamilies.devotional,
    letterSpacing: theme.letterSpacing.normal,
    textAlign: "center",
  },
  textWide: { textAlign: "left" },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing[5],
    paddingTop: theme.spacing[2],
  },
}));
