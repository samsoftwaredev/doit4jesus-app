import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import type { DailyReading } from "./liturgy.types";

/** The day's readings and how to complete one, shared between the Mass tab and each reading's full page. */
export type LiturgySession = {
  completedReadingIds: string[];
  /** Saves one reading as read; also records the day's completion and its achievement after the last one. */
  completeReading: (readingId: string) => Promise<void>;
  date: string;
  readings: DailyReading[];
};

type PublishLiturgySession = (session: LiturgySession | null) => void;

// Two contexts so the screen that publishes the readings never re-renders when the shared value changes.
const PublishContext = createContext<PublishLiturgySession>(() => undefined);
const SessionContext = createContext<LiturgySession | null>(null);

/** Holds the readings the Mass tab is showing so a reading's full page can use the same data and completion logic. */
export function LiturgySessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<LiturgySession | null>(null);
  const publish = useCallback<PublishLiturgySession>((next) => setSession(next), []);
  return (
    <PublishContext.Provider value={publish}>
      <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
    </PublishContext.Provider>
  );
}

/** Called by the owner of the readings (the Mass tab). Pass a memoized value; it is cleared on unmount. */
export function usePublishLiturgySession(session: LiturgySession | null): void {
  const publish = useContext(PublishContext);
  useEffect(() => {
    publish(session);
  }, [publish, session]);
  useEffect(() => () => publish(null), [publish]);
}

/** The readings currently shown on the Mass tab, or null when nothing has loaded (for example after a web reload). */
export function useLiturgySession(): LiturgySession | null {
  return useContext(SessionContext);
}
