import type { AppImageSource } from "@/components/ui/app-image-source";
import type { StyleProp, ViewStyle } from "react-native";

export type VirtueId = "faith" | "discipline" | "courage" | "wisdom" | "charity" | "purity";

export type VirtueTone = VirtueId;

export interface VirtueScore {
  id: VirtueId;
  label: string;
  value: number;
  tone: VirtueTone;
  icon: AppImageSource;
}

export interface VirtueProgressBarProps extends VirtueScore {
  maxValue: number;
}

export interface VirtuesPanelProps {
  virtues?: readonly VirtueScore[];
  maxValue?: number;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}
