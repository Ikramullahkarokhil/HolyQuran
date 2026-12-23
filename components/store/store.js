import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  INFO_BOOK_LANGUAGES,
  getInfoBookLanguageFromAppLanguage,
} from "../infoBookLocalization";

const QURAN_LANGUAGE_PREFERENCE = "quran_language_preference";
const HADITH_LANGUAGE_PREFERENCE = "hadith_language_preference";
const APP_LANGUAGE_PREFERENCE = "app_language_preference";
const INFO_BOOK_LANGUAGE_PREFERENCE = "info_book_language_preference";

const useQuranTranslationStore = create((set) => ({
  translationLanguage: "english",
  setTranslationLanguage: (language) => {
    set({ translationLanguage: language });
    AsyncStorage.setItem(QURAN_LANGUAGE_PREFERENCE, language).catch((error) => {
      console.error("Failed to save Quran translation language:", error);
    });
  },
  initializeQuranTranslationLanguage: async () => {
    try {
      const language =
        (await AsyncStorage.getItem(QURAN_LANGUAGE_PREFERENCE)) || "english";
      set({ translationLanguage: language });
    } catch (error) {
      console.error("Failed to load translation language:", error);
      set({ translationLanguage: "english" });
    }
  },
}));

const useHadithTranslationStore = create((set) => ({
  translationLanguage: "english",
  setTranslationLanguage: (language) => {
    set({ translationLanguage: language });
    AsyncStorage.setItem(HADITH_LANGUAGE_PREFERENCE, language).catch((error) => {
      console.error("Failed to save Hadith translation language:", error);
    });
  },
  initializeHadithTranslationLanguage: async () => {
    try {
      const language =
        (await AsyncStorage.getItem(HADITH_LANGUAGE_PREFERENCE)) || "english";
      set({ translationLanguage: language });
    } catch (error) {
      console.error("Failed to load translation language:", error);
      set({ translationLanguage: "english" });
    }
  },
}));

const useAppLanguageStore = create((set) => ({
  language: "en",
  setLanguage: async (language) => {
    await AsyncStorage.setItem(APP_LANGUAGE_PREFERENCE, language);
    set({ language });
  },
  initializeAppLanguage: async () => {
    try {
      const language =
        (await AsyncStorage.getItem(APP_LANGUAGE_PREFERENCE)) || "en";
      set({ language });
      return language;
    } catch (error) {
      console.error("Failed to load app language:", error);
      set({ language: "en" });
      return "en";
    }
  },
}));

const useInfoBookLanguageStore = create((set, get) => ({
  translationLanguage: "english",
  initialized: false,
  initializing: false,
  initializeInfoBookLanguage: async (appLanguage) => {
    if (get().initialized || get().initializing) return;
    set({ initializing: true });

    try {
      const savedLanguage = await AsyncStorage.getItem(
        INFO_BOOK_LANGUAGE_PREFERENCE,
      );
      if (get().initialized) return;
      const language = INFO_BOOK_LANGUAGES.includes(savedLanguage)
        ? savedLanguage
        : getInfoBookLanguageFromAppLanguage(appLanguage);
      set({
        translationLanguage: language,
        initialized: true,
        initializing: false,
      });
    } catch (error) {
      console.error("Failed to load Kitab translation language:", error);
      if (!get().initialized) {
        set({
          translationLanguage: getInfoBookLanguageFromAppLanguage(appLanguage),
          initialized: true,
          initializing: false,
        });
      }
    }
  },
  setTranslationLanguage: (language) => {
    if (!INFO_BOOK_LANGUAGES.includes(language)) {
      console.error("Unsupported Kitab translation language:", language);
      return;
    }

    set({
      translationLanguage: language,
      initialized: true,
      initializing: false,
    });
    AsyncStorage.setItem(INFO_BOOK_LANGUAGE_PREFERENCE, language).catch(
      (error) => {
        console.error("Failed to save Kitab translation language:", error);
      },
    );
  },
}));

export {
  useQuranTranslationStore,
  useHadithTranslationStore,
  useAppLanguageStore,
  useInfoBookLanguageStore,
};
