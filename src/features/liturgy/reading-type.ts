import type { ReadingType } from "./liturgy.types";

/** Translation key for each reading's name ("First Reading", "Gospel", ...). */
export const READING_TYPE_TRANSLATION_KEYS: Record<ReadingType, string> = {
  FIRST_READING: "liturgy.reading.types.firstReading",
  GOSPEL: "liturgy.reading.types.gospel",
  GOSPEL_ACCLAMATION: "liturgy.reading.types.gospelAcclamation",
  RESPONSORIAL_PSALM: "liturgy.reading.types.responsorialPsalm",
  SECOND_READING: "liturgy.reading.types.secondReading",
};
