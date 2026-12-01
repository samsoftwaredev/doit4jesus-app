import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import {
  LiturgySessionProvider,
  useLiturgySession,
  usePublishLiturgySession,
  type LiturgySession,
} from "./liturgy-session";

const session: LiturgySession = {
  completedReadingIds: ["first-reading"],
  completeReading: jest.fn(async () => undefined),
  date: "2026-08-21",
  readings: [{ citation: "Ez 37:1-14", id: "first-reading", text: "Dry bones.", type: "FIRST_READING" }],
};

function Publisher() {
  usePublishLiturgySession(session);
  return null;
}

function Consumer() {
  const shared = useLiturgySession();
  return (
    <Text>{shared ? `${shared.date}:${shared.readings.length}:${shared.completedReadingIds.join(",")}` : "none"}</Text>
  );
}

function Harness({ publishing }: { publishing: boolean }) {
  return (
    <LiturgySessionProvider>
      {publishing ? <Publisher /> : null}
      <Consumer />
    </LiturgySessionProvider>
  );
}

describe("liturgy session", () => {
  it("has nothing until the Mass tab publishes its readings", async () => {
    await render(<Harness publishing={false} />);

    expect(screen.getByText("none")).toBeTruthy();
  });

  it("shares the published readings with other screens and clears them when the publisher goes away", async () => {
    const view = await render(<Harness publishing />);
    expect(await screen.findByText("2026-08-21:1:first-reading")).toBeTruthy();

    await view.rerender(<Harness publishing={false} />);

    expect(await screen.findByText("none")).toBeTruthy();
  });

  it("is harmless without a provider", async () => {
    await render(
      <>
        <Publisher />
        <Consumer />
      </>,
    );

    expect(screen.getByText("none")).toBeTruthy();
  });
});
