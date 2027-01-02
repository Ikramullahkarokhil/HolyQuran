import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getDateKey,
  recordDailyListeningVerse,
  updateDailyListeningGoal,
} from "./useDailyListeningStore";

const useQuranProgressStore = create(
  persist(
    (set, get) => ({
      lastSurah: null,
      lastAyah: null,
      lastReadAt: null,
      goalVerses: 10,
      todayDate: getDateKey(),
      readVerseIds: [],

      setGoalVerses: (goal) => {
        const goalVerses = Math.max(1, Math.min(100, Number(goal) || 10));
        if (goalVerses !== get().goalVerses) {
          updateDailyListeningGoal(goalVerses).catch((error) =>
            console.error("Failed to save the daily listening goal:", error),
          );
        }
        set({ goalVerses });
      },

      markVerseRead: (surah, ayah) => {
        const today = getDateKey();
        const verseId = `${surah}:${ayah}`;
        const state = get();
        const isNewDay = state.todayDate !== today;
        const readVerseIds = isNewDay ? [] : state.readVerseIds || [];
        const alreadyRead = readVerseIds.includes(verseId);
        const nextReadVerseIds = alreadyRead
          ? readVerseIds
          : [...readVerseIds, verseId];

        set({
          lastSurah: Number(surah),
          lastAyah: Number(ayah),
          lastReadAt: new Date().toISOString(),
          todayDate: today,
          readVerseIds: nextReadVerseIds,
        });
      },

      markVersePlayed: (surah, ayah) => {
        const state = get();
        recordDailyListeningVerse(surah, ayah, state.goalVerses).catch(
          (error) =>
            console.error("Failed to record a completed Quran verse:", error),
        );
      },

      getTodayCount: () => {
        const state = get();
        if (state.todayDate !== getDateKey()) return 0;
        return state.readVerseIds?.length || 0;
      },

    }),
    {
      name: "quran-reading-progress",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        lastSurah: state.lastSurah,
        lastAyah: state.lastAyah,
        lastReadAt: state.lastReadAt,
        goalVerses: state.goalVerses,
        todayDate: state.todayDate,
        readVerseIds: state.readVerseIds,
      }),
    },
  ),
);

export { getDateKey };
export default useQuranProgressStore;
