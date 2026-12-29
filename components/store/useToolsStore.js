import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useToolsStore = create(
  persist(
    (set) => ({
      favorites: [],
      recent: [],
      usageCounts: {},
      toggleFavorite: (id) =>
        set((state) => ({
          favorites: state.favorites.includes(id)
            ? state.favorites.filter((item) => item !== id)
            : [...state.favorites, id],
        })),
      markRecent: (id) =>
        set((state) => ({
          recent: [id, ...state.recent.filter((item) => item !== id)].slice(
            0,
            8,
          ),
          usageCounts: {
            ...state.usageCounts,
            [id]: (state.usageCounts?.[id] || 0) + 1,
          },
        })),
    }),
    {
      name: "quran-learning-tools",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export default useToolsStore;
