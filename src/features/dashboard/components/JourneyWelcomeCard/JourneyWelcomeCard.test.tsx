import { render, screen } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { JourneyWelcomeCard } from "./JourneyWelcomeCard";

describe("JourneyWelcomeCard", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  afterAll(async () => {
    await i18n.changeLanguage("en");
  });

  it("welcomes a male user with accessible overview of every tab", async () => {
    await render(<JourneyWelcomeCard displayName="Mateo" gender="male" />);

    expect(screen.getByRole("header", { name: "Your journey begins, Mateo!" })).toBeTruthy();
    expect(screen.getByText("Here's an overview of the app.")).toBeTruthy();
    expect(screen.getByLabelText("Your path through DoIt4Jesus")).toBeTruthy();
    expect(screen.getByText("Home · Today's Rosary, church times, and reflection.")).toBeTruthy();
    expect(screen.getByText("Rosary · Pray, grow your Garden, and see the leaderboard.")).toBeTruthy();
    expect(screen.getByText("Mass · Church services and today's readings.")).toBeTruthy();
    expect(screen.getByText("Community · Friends, rankings, and prayers by others.")).toBeTruthy();
    expect(screen.getByText("Profile · Badges, progress, and settings.")).toBeTruthy();
    expect(screen.getByLabelText("Home. Today's Rosary, church times, and reflection.")).toBeTruthy();
    expect(screen.getByLabelText("Rosary. Pray, grow your Garden, and see the leaderboard.")).toBeTruthy();
    expect(screen.getByLabelText("Mass. Church services and today's readings.")).toBeTruthy();
    expect(screen.getByLabelText("Community. Friends, rankings, and prayers by others.")).toBeTruthy();
    expect(screen.getByLabelText("Profile. Badges, progress, and settings.")).toBeTruthy();
  });

  it("uses the princess and Spanish content for female and unspecified profiles", async () => {
    await i18n.changeLanguage("es");
    const rendered = await render(<JourneyWelcomeCard displayName="Sofía" gender="female" />);

    expect(screen.getByRole("header", { name: "¡Tu camino comienza, Sofía!" })).toBeTruthy();
    expect(screen.getByText("Aquí tienes una descripción general de la app.")).toBeTruthy();
    expect(screen.getByText("Inicio · El Rosario de hoy, horarios de la iglesia y reflexión.")).toBeTruthy();
    expect(screen.getByLabelText("Inicio. El Rosario de hoy, horarios de la iglesia y reflexión.")).toBeTruthy();

    await rendered.rerender(<JourneyWelcomeCard displayName={null} gender={null} />);

    expect(screen.getByRole("header", { name: "¡Tu camino comienza!" })).toBeTruthy();
  });
});
