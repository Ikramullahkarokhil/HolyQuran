import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useOnboardingStore = create(
  persist(
    (set) => ({
      completed: false,
      termsAccepted: false,
      privacyAccepted: false,
      completeOnboarding: ({ termsAccepted, privacyAccepted }) =>
        set({
          completed: Boolean(termsAccepted && privacyAccepted),
          termsAccepted: Boolean(termsAccepted),
          privacyAccepted: Boolean(privacyAccepted),
        }),
      resetOnboarding: () =>
        set({
          completed: false,
          termsAccepted: false,
          privacyAccepted: false,
        }),
    }),
    {
      name: "quran-app-onboarding",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export default useOnboardingStore;
