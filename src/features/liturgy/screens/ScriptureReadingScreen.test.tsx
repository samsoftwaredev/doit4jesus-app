import { fireEvent, render, screen } from "@testing-library/react-native";
import { useMemo } from "react";

import { i18n } from "@/localization";

import { LiturgySessionProvider, usePublishLiturgySession, type LiturgySession } from "../liturgy-session";
import type { DailyReading } from "../liturgy.types";
import { ScriptureReadingScreen } from "./ScriptureReadingScreen";

const mockBack = jest.fn();
const mockSetParams = jest.fn();
const mockRedirect = jest.fn();

jest.mock("expo-router", () => ({
  Redirect: (props: { href: string }) => {
    mockRedirect(props.href);
    return null;
  },
  useRouter: () => ({ back: mockBack, canGoBack: () => true, setParams: mockSetParams }),
}));

const readings: DailyReading[] = [
  { citation: "Ez 37:1-14", id: "first-reading", text: "Dry bones, hear the word of the LORD.", type: "FIRST_READING" },
  { citation: "Ps 107:2-9", id: "psalm", text: "Give thanks to the LORD.", type: "RESPONSORIAL_PSALM" },
  { citation: "Mt 22:34-40", id: "gospel", text: "You shall love the Lord your God.", type: "GOSPEL" },
];

const completeReading = jest.fn(async (_readingId: string) => undefined);

function Publisher({ completedReadingIds }: { completedReadingIds: string[] }) {
  const session = useMemo<LiturgySession>(
    () => ({ completedReadingIds, completeReading, date: "2026-08-21", readings }),
    [completedReadingIds],
  );
  usePublishLiturgySession(session);
  return null;
}

const NONE: string[] = [];

function Page({ completedReadingIds = NONE, readingId }: { completedReadingIds?: string[]; readingId: string }) {
  return (
    <LiturgySessionProvider>
      <Publisher completedReadingIds={completedReadingIds} />
      <ScriptureReadingScreen readingId={readingId} />
    </LiturgySessionProvider>
  );
}

/** Tells the text area how big it and its content are, as the device would. */
async function layOutText(label: string, viewportHeight: number, contentHeight: number) {
  const scroll = await screen.findByLabelText(label);
  await fireEvent(scroll, "layout", { nativeEvent: { layout: { height: viewportHeight } } });
  await fireEvent(scroll, "contentSizeChange", 0, contentHeight);
  return scroll;
}

describe("ScriptureReadingScreen", () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await i18n.changeLanguage("en");
  });

  it("shows the whole reading on its own page with its type, citation, and day progress", async () => {
    await render(<Page completedReadingIds={["first-reading"]} readingId="gospel" />);

    expect(await screen.findByText("You shall love the Lord your God.")).toBeTruthy();
    expect(screen.getByText("Gospel")).toBeTruthy();
    expect(screen.getByText("Mt 22:34-40")).toBeTruthy();
    expect(screen.getByText("1 of 3 completed")).toBeTruthy();
    expect(screen.getByText("You've reached the end of this reading.")).toBeTruthy();
  });

  it("goes back to the Mass tab", async () => {
    await render(<Page readingId="gospel" />);

    await fireEvent.press(await screen.findByLabelText("Go back"));

    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  describe("completing the reading", () => {
    it("keeps 'Mark as Read' locked until the end of a long text is reached", async () => {
      await render(<Page readingId="gospel" />);
      const scroll = await layOutText("Gospel, Mt 22:34-40, Scripture text", 600, 2000);

      expect(screen.getByText("Read to the End")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Read to the End" }).props.accessibilityState.disabled).toBe(true);

      await fireEvent.press(screen.getByText("Read to the End"));
      expect(completeReading).not.toHaveBeenCalled();

      await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { y: 800 } } });
      expect(screen.getByText("Read to the End")).toBeTruthy();

      await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { y: 1400 } } });
      expect(await screen.findByText("Mark as Read")).toBeTruthy();
    });

    it("unlocks immediately when the whole text already fits on screen", async () => {
      await render(<Page readingId="gospel" />);
      await layOutText("Gospel, Mt 22:34-40, Scripture text", 600, 300);

      await fireEvent.press(await screen.findByText("Mark as Read"));

      expect(completeReading).toHaveBeenCalledWith("gospel");
    });

    it("shows Completed and does not offer to complete a finished reading again", async () => {
      await render(<Page completedReadingIds={["gospel"]} readingId="gospel" />);
      await layOutText("Gospel, Mt 22:34-40, Scripture text", 600, 300);

      expect(screen.getByText("Completed")).toBeTruthy();
      await fireEvent.press(screen.getByText("Completed"));
      expect(completeReading).not.toHaveBeenCalled();
    });

    it("shows a retryable error when saving fails", async () => {
      completeReading.mockRejectedValueOnce(new Error("Network error"));
      await render(<Page readingId="gospel" />);
      await layOutText("Gospel, Mt 22:34-40, Scripture text", 600, 300);

      await fireEvent.press(await screen.findByText("Mark as Read"));

      expect(await screen.findByRole("alert")).toHaveTextContent("Your reading could not be saved. Please try again.");

      await fireEvent.press(screen.getByText("Mark as Read"));
      expect(completeReading).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  describe("moving between the day's readings", () => {
    it("starts with no previous reading and a chevron to the next one, labelled with its type", async () => {
      await render(<Page readingId="first-reading" />);

      expect(await screen.findByText("Dry bones, hear the word of the LORD.")).toBeTruthy();
      expect(screen.queryByLabelText(/^Go to First Reading/)).toBeNull();
      expect(screen.getByLabelText("Go to Responsorial Psalm")).toBeTruthy();

      await fireEvent.press(screen.getByLabelText("Go to Responsorial Psalm"));
      expect(mockSetParams).toHaveBeenCalledWith({ readingId: "psalm" });
    });

    it("offers both neighbors from a middle reading", async () => {
      await render(<Page readingId="psalm" />);

      await fireEvent.press(await screen.findByLabelText("Go to First Reading"));
      expect(mockSetParams).toHaveBeenLastCalledWith({ readingId: "first-reading" });

      await fireEvent.press(screen.getByLabelText("Go to Gospel"));
      expect(mockSetParams).toHaveBeenLastCalledWith({ readingId: "gospel" });
    });

    it("has no next reading after the last one", async () => {
      await render(<Page readingId="gospel" />);

      expect(await screen.findByLabelText("Go to Responsorial Psalm")).toBeTruthy();
      expect(screen.queryByLabelText(/^Go to Gospel/)).toBeNull();
    });

    it("starts the next reading fresh: its text, and a locked button again", async () => {
      const view = await render(<Page readingId="first-reading" />);
      await layOutText("First Reading, Ez 37:1-14, Scripture text", 600, 300);
      expect(await screen.findByText("Mark as Read")).toBeTruthy();

      await view.rerender(<Page readingId="psalm" />);

      expect(await screen.findByText("Give thanks to the LORD.")).toBeTruthy();
      expect(screen.getByText("Read to the End")).toBeTruthy();
    });
  });

  describe("when the day's readings aren't available", () => {
    it("returns to the Mass tab for a reading that isn't in today's list", async () => {
      await render(<Page readingId="no-such-reading" />);

      expect(mockRedirect).toHaveBeenCalledWith("/mass");
    });

    it("returns to the Mass tab when nothing has been loaded, for example after a web reload", async () => {
      await render(
        <LiturgySessionProvider>
          <ScriptureReadingScreen readingId="gospel" />
        </LiturgySessionProvider>,
      );

      expect(mockRedirect).toHaveBeenCalledWith("/mass");
    });
  });

  it("speaks Spanish", async () => {
    await i18n.changeLanguage("es");
    await render(<Page readingId="psalm" />);

    expect(await screen.findByText("Salmo responsorial")).toBeTruthy();
    expect(screen.getByLabelText("Ir a Primera lectura")).toBeTruthy();
    expect(screen.getByLabelText("Ir a Evangelio")).toBeTruthy();
    expect(screen.getByText("Lee hasta el final")).toBeTruthy();
  });
});
