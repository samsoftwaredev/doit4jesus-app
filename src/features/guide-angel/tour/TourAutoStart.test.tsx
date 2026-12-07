import { render, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { TourContext, type TourContextValue } from "./TourContext";
import { TourAutoStart } from "./TourAutoStart";

const mockReadSeen = jest.fn();
const start = jest.fn();
let mockProfileState: {
  churchStepPending: boolean;
  profile: { profileSetup: { complete: boolean }; userId: string } | null;
};

jest.mock("../guide-progress", () => ({ readGuideTourSeen: (...args: unknown[]) => mockReadSeen(...args) }));
jest.mock("@/features/profile", () => ({ useCurrentProfile: () => mockProfileState }));

function contextValue(stepIndex: number | null = null): TourContextValue {
  return {
    finish: jest.fn(),
    measureTarget: jest.fn(),
    next: jest.fn(),
    previous: jest.fn(),
    registerTarget: jest.fn(),
    setTabBarSpec: jest.fn(),
    start,
    stepIndex,
    tabBarSpec: null,
  };
}

async function renderAutoStart(stepIndex: number | null = null) {
  const wrap = ({ children }: { children: ReactNode }) => (
    <TourContext.Provider value={contextValue(stepIndex)}>{children}</TourContext.Provider>
  );
  return render(<TourAutoStart />, { wrapper: wrap });
}

describe("TourAutoStart", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockReadSeen.mockResolvedValue(false);
    mockProfileState = { churchStepPending: false, profile: { profileSetup: { complete: true }, userId: "user-1" } };
  });

  it("starts the tour for a user who finished onboarding and hasn't seen it", async () => {
    await renderAutoStart();

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(mockReadSeen).toHaveBeenCalledWith("user-1");
  });

  it("stays quiet when the tour was already seen", async () => {
    mockReadSeen.mockResolvedValue(true);

    await renderAutoStart();

    await waitFor(() => expect(mockReadSeen).toHaveBeenCalled());
    expect(start).not.toHaveBeenCalled();
  });

  it("waits while the church step is still pending", async () => {
    mockProfileState = { churchStepPending: true, profile: { profileSetup: { complete: true }, userId: "user-1" } };

    await renderAutoStart();

    expect(mockReadSeen).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });

  it("waits until profile setup is complete", async () => {
    mockProfileState = { churchStepPending: false, profile: { profileSetup: { complete: false }, userId: "user-1" } };

    await renderAutoStart();

    expect(mockReadSeen).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });

  it("does nothing without a profile", async () => {
    mockProfileState = { churchStepPending: false, profile: null };

    await renderAutoStart();

    expect(mockReadSeen).not.toHaveBeenCalled();
  });

  it("never interrupts a tour that is already running", async () => {
    await renderAutoStart(2);

    expect(mockReadSeen).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });
});
