import type { AppImageSource } from "@/components/ui/app-image-source";
import type { ImageProps, ImageStyle } from "expo-image";
import type { StyleProp } from "react-native";

export type ResponsiveImageSource = AppImageSource;

export interface ResponsiveImageProps extends Omit<ImageProps, "source" | "style"> {
  mobileSource: ResponsiveImageSource;
  tabletSource?: ResponsiveImageSource;
  desktopSource?: ResponsiveImageSource;
  preserveAspectRatio?: boolean;
  style?: StyleProp<ImageStyle>;
}
