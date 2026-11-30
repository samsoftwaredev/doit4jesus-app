import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { GuideAngel } from "./GuideAngel";

const reanimated = jest.requireMock("react-native-reanimated") as { useReducedMotion: jest.Mock };
let mockCanvasShouldFail = false;
const mockScene = jest.fn((_props: { pose: string; reduceMotion: boolean }) => null);

jest.mock(
  "@/features/churches/church-globe-renderer",
  () => ({
    Canvas: ({ children, frameloop }: { children: ReactNode; frameloop: string }) => {
      const { View } = jest.requireActual<typeof import("react-native")>("react-native");
      if (mockCanvasShouldFail) throw new Error("WebGL context unavailable");
      return <View accessibilityLabel={`angel-canvas-${frameloop}`}>{children}</View>;
    },
  }),
  { virtual: true },
);

jest.mock("./GabiAngelScene", () => ({
  GabiAngelScene: (props: { pose: string; reduceMotion: boolean }) => mockScene(props),
}));

describe("GuideAngel", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockCanvasShouldFail = false;
    reanimated.useReducedMotion.mockReturnValue(false);
    await i18n.changeLanguage("en");
  });

  it("renders Gabi in a labelled 3D viewport that animates every frame", async () => {
    await render(<GuideAngel pose="wave" size={140} />);

    expect(screen.getByLabelText("Gabi, your guide angel")).toBeTruthy();
    expect(screen.getByLabelText("angel-canvas-always")).toBeTruthy();
    expect(mockScene).toHaveBeenCalledWith({ pose: "wave", reduceMotion: false });
    expect(screen.getByTestId("guide-angel").props.style).toEqual({ height: 140, width: 140 });
  });

  it("draws a single static frame when reduced motion is on", async () => {
    reanimated.useReducedMotion.mockReturnValue(true);

    await render(<GuideAngel />);

    expect(screen.getByLabelText("angel-canvas-demand")).toBeTruthy();
    expect(mockScene).toHaveBeenCalledWith({ pose: "rest", reduceMotion: true });
  });

  it("falls back to a static badge when 3D rendering fails", async () => {
    mockCanvasShouldFail = true;
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined);

    await render(<GuideAngel />);

    expect(screen.getByTestId("guide-angel-fallback")).toBeTruthy();
    expect(screen.getByLabelText("Gabi, your guide angel")).toBeTruthy();
    consoleError.mockRestore();
  });

  it("localizes the accessible name in Spanish", async () => {
    await i18n.changeLanguage("es");

    await render(<GuideAngel />);

    expect(screen.getByLabelText("Gabi, tu ángel guía")).toBeTruthy();
  });
});
