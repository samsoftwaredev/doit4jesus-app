import { fireEvent, render, screen } from "@testing-library/react-native";

import { i18n } from "@/localization";

import { ScriptureReadingRow } from "./ScriptureReadingRow";

const baseReading = {
  citation: "Ez 37:1-14",
  id: "first-reading",
  text: "Dry bones, hear the word of the LORD.",
  type: "FIRST_READING" as const,
};

describe("ScriptureReadingRow", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("renders the reading type and citation", async () => {
    await render(<ScriptureReadingRow completed={false} onOpen={jest.fn()} reading={baseReading} />);

    expect(screen.getByText("First Reading")).toBeTruthy();
    expect(screen.getByText("Ez 37:1-14")).toBeTruthy();
    expect(screen.getByText("Read")).toBeTruthy();
  });

  it("opens the reading on its own page when pressed, without showing the text inline", async () => {
    const onOpen = jest.fn();
    await render(<ScriptureReadingRow completed={false} onOpen={onOpen} reading={baseReading} />);

    await fireEvent.press(screen.getByLabelText("Open First Reading, Ez 37:1-14"));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Dry bones, hear the word of the LORD.")).toBeNull();
    expect(screen.queryByText("Mark as Read")).toBeNull();
  });

  it("explains that the reading opens on its own page", async () => {
    await render(<ScriptureReadingRow completed={false} onOpen={jest.fn()} reading={baseReading} />);

    expect(screen.getByLabelText("Open First Reading, Ez 37:1-14").props.accessibilityHint).toBe(
      "Opens this Scripture reading on its own page.",
    );
  });

  it("still opens a completed reading so it can be read again", async () => {
    const onOpen = jest.fn();
    await render(<ScriptureReadingRow completed onOpen={onOpen} reading={baseReading} />);

    await fireEvent.press(screen.getByLabelText("Open First Reading, Ez 37:1-14"));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("names each reading type", async () => {
    await render(
      <ScriptureReadingRow
        completed={false}
        onOpen={jest.fn()}
        reading={{ ...baseReading, type: "RESPONSORIAL_PSALM" }}
      />,
    );

    expect(screen.getByText("Responsorial Psalm")).toBeTruthy();
  });

  it("speaks Spanish", async () => {
    await i18n.changeLanguage("es");

    await render(<ScriptureReadingRow completed={false} onOpen={jest.fn()} reading={baseReading} />);

    expect(screen.getByText("Leer")).toBeTruthy();
    expect(screen.getByLabelText("Abrir Primera lectura, Ez 37:1-14")).toBeTruthy();
  });
});
