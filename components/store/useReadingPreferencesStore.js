import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useReadingPreferencesStore = create(
  persist(
    (set) => ({
      arabicFontSize: 22,
      translationFontSize: 15,
      lineHeight: 24,
      arabicFontFamily: "KFGQPC Uthmanic Script HAFS Regular",
      translationFontFamily: "System",
      showArabic: true,
      showTranslation: true,
      showTafseer: true,
      setArabicFontSize: (size) =>
        set({ arabicFontSize: Math.max(18, Math.min(32, Number(size) || 22)) }),
      setTranslationFontSize: (size) =>
        set({
          translationFontSize: Math.max(12, Math.min(22, Number(size) || 15)),
        }),
      setLineHeight: (size) =>
        set({ lineHeight: Math.max(20, Math.min(36, Number(size) || 24)) }),
      setArabicFontFamily: (family) =>
        set({
          arabicFontFamily:
            family || "KFGQPC Uthmanic Script HAFS Regular",
        }),
      setTranslationFontFamily: (family) =>
        set({ translationFontFamily: family || "System" }),
      setShowTranslation: (show) => set({ showTranslation: Boolean(show) }),
      setShowTafseer: (show) => set({ showTafseer: Boolean(show) }),
      setShowArabic: (show) => set({ showArabic: Boolean(show) }),
      reset: () =>
        set({
          arabicFontSize: 22,
          translationFontSize: 15,
          lineHeight: 24,
          arabicFontFamily: "KFGQPC Uthmanic Script HAFS Regular",
          translationFontFamily: "System",
          showArabic: true,
          showTranslation: true,
          showTafseer: true,
        }),
    }),
    {
      name: "quran-reading-preferences",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export default useReadingPreferencesStore;
