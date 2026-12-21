import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";

import { i18n } from "@/localization";

import { AuthMessage, AuthScreen, AuthTextInput } from "./AuthScreen";

const mockBack = jest.fn();

jest.mock("expo-router", () => ({ useRouter: () => ({ back: mockBack, canGoBack: () => true }) }));

describe("AuthScreen", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("renders an accessible chevron back button on authentication pages", async () => {
    await render(
      <AuthScreen subtitle="Continue your journey." title="Sign in">
        <Text>Authentication form</Text>
      </AuthScreen>,
    );

    expect(screen.getByText("WELCOME")).toBeTruthy();
    expect(screen.getByText("Sign in")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Go back" }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it("sizes the form card to its content so inputs are not squashed together", async () => {
    await render(
      <AuthScreen subtitle="Continue your journey." title="Sign in">
        <Text>Authentication form</Text>
      </AuthScreen>,
    );

    const style = StyleSheet.flatten(screen.getByTestId("auth-card").props.style);
    expect(style).toMatchObject({ flexGrow: 0, flexShrink: 0 });
    expect(style.flexBasis).not.toBe("100%");
  });

  it("can place the title and subtitle beside the back button", async () => {
    await render(
      <AuthScreen compactHeader subtitle="Continue your journey." title="Sign in">
        <Text>Authentication form</Text>
      </AuthScreen>,
    );

    expect(screen.getByTestId("page-header-compact-row")).toBeTruthy();
    expect(screen.getByRole("header", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByText("Continue your journey.")).toBeTruthy();
  });

  it("renders text inputs and both message tones", async () => {
    const rendered = await render(
      <>
        <AuthTextInput accessibilityLabel="Email" label="Email" value="" />
        <AuthMessage>Something went wrong.</AuthMessage>
      </>,
    );

    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByText("Something went wrong.")).toBeTruthy();

    await rendered.rerender(<AuthMessage tone="success">Welcome back.</AuthMessage>);
    expect(screen.getByText("Welcome back.")).toBeTruthy();
  });

  it("exposes field validation errors as accessible alerts", async () => {
    await render(
      <AuthTextInput
        accessibilityLabel="Email"
        errorMessage="Enter a valid email address."
        label="Email"
        value="invalid"
      />,
    );

    expect(screen.getByLabelText("Email").props.accessibilityHint).toBe("Enter a valid email address.");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
  });

  it("localizes the shared authentication eyebrow and back action", async () => {
    await i18n.changeLanguage("es");

    await render(
      <AuthScreen subtitle="Continúa tu camino." title="Iniciar sesión">
        <Text>Formulario</Text>
      </AuthScreen>,
    );

    expect(screen.getByText("BIENVENIDO")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Volver" })).toBeTruthy();
  });
});
