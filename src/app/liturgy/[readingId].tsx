import { useLocalSearchParams } from "expo-router";

import { ScriptureReadingScreen } from "@/features/liturgy/screens";

/** Full-page view of one of today's Scripture readings. */
export default function ScriptureReadingRoute() {
  const { readingId } = useLocalSearchParams<{ readingId: string }>();
  return <ScriptureReadingScreen readingId={Array.isArray(readingId) ? readingId[0] : readingId} />;
}
