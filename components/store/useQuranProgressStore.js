import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const getDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

const useQuranProgressStore = create(
  persist(
    (set, get) => ({
      lastSurah: null,
      lastAyah: null,
      lastReadAt: null,
      goalVerses: 10,
      todayDate: getDateKey(),
      readVerseIds: [],
      todayPlayedDate: getDateKey(),
      playedVerseIds: [],
      activeDays: [],

      setGoalVerses: (goal) =>
        set({ goalVerses: Math.max(1, Math.min(100, Number(goal) || 10)) }),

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

        const activeDays = isNewDay ? [] : state.activeDays || [];
        const nextActiveDays = activeDays.includes(today)
          ? activeDays
          : [...activeDays, today].slice(-365);

        set({
          lastSurah: Number(surah),
          lastAyah: Number(ayah),
          lastReadAt: new Date().toISOString(),
          todayDate: today,
          readVerseIds: nextReadVerseIds,
          activeDays: nextActiveDays,
        });
      },

      markVersePlayed: (surah, ayah) => {
        const today = getDateKey();
        const verseId = `${surah}:${ayah}`;
        const state = get();
        const isNewDay = state.todayPlayedDate !== today;
        const playedVerseIds = isNewDay ? [] : state.playedVerseIds || [];
        if (playedVerseIds.includes(verseId)) return;
        const activeDays = state.activeDays || [];
        const nextActiveDays = activeDays.includes(today)
          ? activeDays
          : [...activeDays, today].slice(-365);
        set({
          todayPlayedDate: today,
          playedVerseIds: [...playedVerseIds, verseId],
          activeDays: nextActiveDays,
        });
      },

      getTodayCount: () => {
        const state = get();
        if (state.todayDate !== getDateKey()) return 0;
        return state.readVerseIds?.length || 0;
      },

      getTodayPlayedCount: () => {
        const state = get();
        if (state.todayPlayedDate !== getDateKey()) return 0;
        return state.playedVerseIds?.length || 0;
      },
    }),
    {
      name: "quran-reading-progress",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export { getDateKey };
export default useQuranProgressStore;
