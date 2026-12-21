import "react-native-gesture-handler/jestSetup";
import "@/localization/i18n";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("expo-localization", () => ({
  getLocales: jest.fn(() => [{ languageCode: "en", languageTag: "en-US", textDirection: "ltr" }]),
  useLocales: jest.fn(() => [{ languageCode: "en", languageTag: "en-US", textDirection: "ltr" }]),
}));

jest.mock("expo-splash-screen", () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), canGoBack: jest.fn(() => true), navigate: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native-reanimated", () => {
  const ReactNative = jest.requireActual("react-native");
  const sharedValue = (value: unknown) => ({ value });
  const transition = { duration: () => undefined };

  return {
    ...ReactNative.Animated,
    default: ReactNative.Animated,
    Easing: ReactNative.Easing,
    FadeIn: transition,
    FadeInUp: transition,
    cancelAnimation: jest.fn(),
    useAnimatedStyle: (updater: () => unknown) => updater(),
    useEvent: (handler: unknown) => handler,
    useReducedMotion: jest.fn(() => true),
    useSharedValue: sharedValue,
    withDelay: (_delay: number, value: unknown) => value,
    withRepeat: (value: unknown) => value,
    withSequence: jest.fn((...values: unknown[]) => values.at(-1)),
    withSpring: (value: unknown) => value,
    withTiming: jest.fn((value: unknown) => value),
  };
});

// GestureDetector requires a GestureHandlerRootView ancestor; tests render screens in isolation.
jest.mock("react-native-gesture-handler/lib/module/GestureHandlerRootViewContext", () => {
  const { createContext } = jest.requireActual("react");
  return { __esModule: true, default: createContext(true) };
});
