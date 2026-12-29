import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useKhatamStore = create(
  persist(
    (set) => ({
      durationDays: 30,
      startDate: null,
      completedJuz: [],
      setDurationDays: (durationDays) =>
        set({
          durationDays: [7, 15, 30, 60, 90].includes(Number(durationDays))
            ? Number(durationDays)
            : 30,
        }),
      startPlan: (durationDays = 30) =>
        set({
          durationDays,
          startDate: new Date().toISOString(),
          completedJuz: [],
        }),
      toggleJuz: (juz) =>
        set((state) => {
          const id = Number(juz);
          if (!Number.isInteger(id) || id < 1 || id > 30) return state;
          const completedJuz = state.completedJuz.includes(id)
            ? state.completedJuz.filter((item) => item !== id)
            : [...state.completedJuz, id].sort((a, b) => a - b);
          return { completedJuz };
        }),
      resetPlan: () =>
        set({ startDate: null, completedJuz: [], durationDays: 30 }),
    }),
    {
      name: "quran-khatam-plan",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export default useKhatamStore;
