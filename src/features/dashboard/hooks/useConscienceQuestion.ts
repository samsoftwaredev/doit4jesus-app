import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import type { ScreenDataResponse } from "@/features/screen-data";
import { logDevelopmentError } from "@/lib/development-logger";

import { getConscienceQuestion, getConscienceQuestions, parseConscienceQuestionData } from "../dashboard.api";
import type { ConscienceQuestionListItemViewModel, ConscienceQuestionViewModel } from "../dashboard.types";

/** Loads today's examination question and, on demand, the full list of questions. */
export function useConscienceQuestion(initialData?: ScreenDataResponse) {
  const [conscience, setConscience] = useState<ConscienceQuestionViewModel | null>(null);
  const [conscienceQuestions, setConscienceQuestions] = useState<ConscienceQuestionListItemViewModel[]>([]);
  const [conscienceError, setConscienceError] = useState(false);
  const [conscienceQuestionsError, setConscienceQuestionsError] = useState(false);
  const [isLoadingConscience, setIsLoadingConscience] = useState(true);
  const [isLoadingConscienceQuestions, setIsLoadingConscienceQuestions] = useState(false);

  const loadConscience = useCallback(async () => {
    setIsLoadingConscience(true);
    setConscienceError(false);
    try {
      const section = initialData?.sections.examinationQuestion;
      setConscience(section ? parseConscienceQuestionData(section.data) : await getConscienceQuestion());
    } catch (error) {
      logDevelopmentError("loading the examination question", error);
      setConscience(null);
      setConscienceError(true);
    } finally {
      setIsLoadingConscience(false);
    }
  }, [initialData]);

  /** Loads the complete examination of conscience whenever the user opens its full list. */
  const loadConscienceQuestions = useCallback(async () => {
    setIsLoadingConscienceQuestions(true);
    setConscienceQuestionsError(false);
    try {
      setConscienceQuestions(await getConscienceQuestions());
    } catch (error) {
      logDevelopmentError("loading examination questions", error);
      setConscienceQuestions([]);
      setConscienceQuestionsError(true);
    } finally {
      setIsLoadingConscienceQuestions(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadConscience();
    }, [loadConscience]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void loadConscience();
    });
    return () => subscription.remove();
  }, [loadConscience]);

  return {
    conscience,
    conscienceError,
    conscienceQuestions,
    conscienceQuestionsError,
    isLoadingConscience,
    isLoadingConscienceQuestions,
    loadConscience,
    loadConscienceQuestions,
  };
}
