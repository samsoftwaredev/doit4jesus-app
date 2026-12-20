import type { ComponentRef } from "react";
import type { ScrollView, View } from "react-native";

// React Native 0.88 types View/ScrollView as function components; ref targets are their instances.
export type ViewInstance = ComponentRef<typeof View>;
export type ScrollViewInstance = ComponentRef<typeof ScrollView>;
