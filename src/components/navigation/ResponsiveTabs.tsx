import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Tabs } from "expo-router";
import { useEffect } from "react";
import { type ColorValue, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useTourInternals } from "@/features/guide-angel/tour/TourContext";

import { FloatingTabBarInsetProvider } from "./FloatingTabBarInset";
import { useResponsiveLayout } from "@/hooks/useResponsiveLayout";
import { useAppTheme } from "@/theme/AppThemeProvider";
import { theme } from "@/theme/tokens";

const tabIconNames = {
  community: "account-group-outline",
  home: "home-variant-outline",
  mass: "church-outline",
  profile: "account-circle-outline",
  rosary: "hands-pray",
} as const;

type TabIconProps = {
  color: ColorValue;
  name: (typeof tabIconNames)[keyof typeof tabIconNames];
  size: number;
};

/** Renders a decorative navigation glyph while the tab label remains the accessible name. */
function TabIcon({ color, name, size }: TabIconProps) {
  return <MaterialCommunityIcons accessible={false} color={color as string} name={name} size={size} />;
}

const phoneTabItemStyle: ViewStyle = {
  alignItems: "center",
  justifyContent: "center",
  minHeight: theme.sizes.touchTarget,
};

/** Rounds only the outer ends of the pill; the middle tab keeps square edges. */
const homeTabPillStyle: ViewStyle = {
  borderBottomLeftRadius: theme.radii.pill,
  borderTopLeftRadius: theme.radii.pill,
};
const profileTabPillStyle: ViewStyle = {
  borderBottomRightRadius: theme.radii.pill,
  borderTopRightRadius: theme.radii.pill,
};

/** Keeps bottom tabs through tablet widths and presents an expanded side rail on desktop. */
export function ResponsiveTabs() {
  const { t } = useTranslation();
  const { textScale, theme: appTheme } = useAppTheme();
  const { fontScale, width } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= theme.breakpoints.desktop;
  const scaledBottomBarHeight =
    theme.sizes.bottomNavigationHeight + Math.max(0, Math.ceil((fontScale - 1) * theme.spacing[5]));

  const pillBottomMargin = Math.max(insets.bottom, theme.spacing[3]);
  // Screens reserve this much room so content scrolls clear of the floating pill.
  const floatingInset = isDesktop ? 0 : scaledBottomBarHeight + pillBottomMargin + theme.spacing[3];

  const { setTabBarSpec } = useTourInternals();
  useEffect(
    /** Tells the guided tour where each tab button sits so it can ring the active one. */
    function publishTabBarLayout() {
      setTabBarSpec({
        barHeight: scaledBottomBarHeight,
        bottomMargin: pillBottomMargin,
        gutter: theme.spacing[4],
        isDesktop,
        itemHeight: fontScale >= 1.3 ? theme.spacing[16] : theme.spacing[14],
        railPaddingHorizontal: theme.spacing[3],
        railPaddingTop: theme.spacing[5],
        sidebarWidth: theme.sizes.sidebarWidth,
        tabCount: 5,
      });
    },
    [fontScale, isDesktop, pillBottomMargin, scaledBottomBarHeight, setTabBarSpec],
  );

  return (
    <FloatingTabBarInsetProvider value={floatingInset}>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: {
            backgroundColor: appTheme.colors.background.primary,
          },
          tabBarAccessibilityLabel: t("navigation.primary"),
          tabBarActiveTintColor: appTheme.colors.icon.active,
          tabBarHideOnKeyboard: true,
          tabBarInactiveTintColor: appTheme.colors.icon.muted,
          tabBarItemStyle: isDesktop
            ? {
                borderRadius: theme.radii.md,
                flexGrow: 0,
                minHeight: fontScale >= 1.3 ? theme.spacing[16] : theme.spacing[14],
                width: "100%",
              }
            : phoneTabItemStyle,
          tabBarLabelPosition: isDesktop ? "beside-icon" : "below-icon",
          tabBarLabelStyle: {
            fontFamily: theme.fontFamilies.bodyMedium,
            fontSize: theme.fontSizes.xs * textScale,
            fontWeight: theme.fontWeights.semibold,
            letterSpacing: theme.letterSpacing.wide,
            lineHeight: theme.lineHeights.xs * textScale,
            marginTop: isDesktop ? theme.spacing[0] : theme.spacing[0.5],
            textAlign: isDesktop ? "left" : "center",
          },
          tabBarPosition: isDesktop ? "left" : "bottom",
          tabBarStyle: isDesktop
            ? {
                backgroundColor: appTheme.colors.surface.navigation,
                borderRightColor: appTheme.colors.border.default,
                borderRightWidth: theme.borderWidths.thin,
                borderTopWidth: theme.spacing[0],
                height: "100%",
                paddingHorizontal: theme.spacing[3],
                paddingVertical: theme.spacing[5],
                width: theme.sizes.sidebarWidth,
              }
            : {
                // A floating pill holding Home, Rosary, Mass, Community, and Profile as connected segments.
                // Absolute so the area around the pill is transparent and screen content shows through.
                backgroundColor: appTheme.colors.surface.navigation,
                borderColor: appTheme.colors.border.default,
                borderRadius: theme.radii.pill,
                borderTopColor: appTheme.colors.border.default,
                borderWidth: theme.borderWidths.thin,
                height: scaledBottomBarHeight,
                bottom: pillBottomMargin,
                left: theme.spacing[4],
                overflow: "hidden",
                position: "absolute",
                right: theme.spacing[4],
                paddingBottom: theme.spacing[0],
                paddingTop: theme.spacing[0],
              },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            tabBarItemStyle: isDesktop ? undefined : [phoneTabItemStyle, homeTabPillStyle],
            tabBarAccessibilityLabel: t("navigation.homeTab"),
            tabBarIcon: ({ color, size }) => <TabIcon color={color} name={tabIconNames.home} size={size} />,
            title: t("navigation.home"),
          }}
        />
        <Tabs.Screen
          name="prayer"
          options={{
            tabBarAccessibilityLabel: t("navigation.rosaryTab"),
            tabBarIcon: ({ color, size }) => <TabIcon color={color} name={tabIconNames.rosary} size={size} />,
            title: t("navigation.rosary"),
          }}
        />
        <Tabs.Screen
          name="mass"
          options={{
            tabBarAccessibilityLabel: t("navigation.massTab"),
            tabBarIcon: ({ color, size }) => <TabIcon color={color} name={tabIconNames.mass} size={size} />,
            title: t("navigation.mass"),
          }}
        />
        <Tabs.Screen
          name="community"
          options={{
            tabBarAccessibilityLabel: t("navigation.communityTab"),
            tabBarIcon: ({ color, size }) => <TabIcon color={color} name={tabIconNames.community} size={size} />,
            title: t("navigation.community"),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            tabBarItemStyle: isDesktop ? undefined : [phoneTabItemStyle, profileTabPillStyle],
            tabBarAccessibilityLabel: t("navigation.profileTab"),
            tabBarIcon: ({ color, size }) => <TabIcon color={color} name={tabIconNames.profile} size={size} />,
            title: t("navigation.profile"),
          }}
        />
      </Tabs>
    </FloatingTabBarInsetProvider>
  );
}
