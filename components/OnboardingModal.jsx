import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";
import { Icon, useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import useThemeStore from "./store/useThemeStore";
import { useAppLanguageStore } from "./store/store";
import useQuranProgressStore from "./store/useQuranProgressStore";
import useOnboardingStore from "./store/useOnboardingStore";
import { AnimatedModalSheet } from "./AnimationEngine";

const withAlpha = (color, alpha) => {
  if (typeof color !== "string" || !color.startsWith("#")) {
    return `rgba(37, 135, 216, ${alpha})`;
  }

  const raw = color.slice(1);
  const normalized =
    raw.length === 3
      ? raw
          .split("")
          .map((character) => character + character)
          .join("")
      : raw.length === 8
        ? raw.slice(0, 6)
        : raw;
  if (normalized.length !== 6) return `rgba(37, 135, 216, ${alpha})`;

  const red = Number.parseInt(normalized.slice(0, 2), 16);
  const green = Number.parseInt(normalized.slice(2, 4), 16);
  const blue = Number.parseInt(normalized.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
};

const OnboardingModal = () => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const colorScheme = useColorScheme();
  const [step, setStep] = useState(0);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const completed = useOnboardingStore((state) => state.completed);
  const completeOnboarding = useOnboardingStore(
    (state) => state.completeOnboarding,
  );
  const { language, setLanguage } = useAppLanguageStore();
  const themeMode = useThemeStore((state) => state.themeMode);
  const setThemeMode = useThemeStore((state) => state.setThemeMode);
  const goalVerses = useQuranProgressStore((state) => state.goalVerses);
  const setGoalVerses = useQuranProgressStore((state) => state.setGoalVerses);

  const colors = useMemo(
    () => ({
      accent: theme.colors.progressColor || theme.colors.primary,
      text: theme.colors.onSurface,
      secondary: theme.colors.onSurfaceVariant,
      surface: theme.colors.surface,
      border: theme.colors.outlineVariant,
    }),
    [theme],
  );

  const finishOnboarding = () => {
    if (!termsAccepted || !privacyAccepted) return;
    completeOnboarding({
      termsAccepted: true,
      privacyAccepted: true,
    });
  };

  return (
    <Modal
      transparent
      visible={!completed}
      animationType="fade"
      onRequestClose={() => {}}
    >
      <View style={styles.overlay}>
        <AnimatedModalSheet
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          entering="fadeUp"
        >
          <View style={styles.progress}>
            {[0, 1, 2, 3].map((item) => (
              <View
                key={item}
                style={[
                  styles.progressDot,
                  {
                    backgroundColor:
                      item === step
                        ? colors.accent
                        : item < step
                          ? withAlpha(colors.accent, 0.45)
                          : colors.border,
                  },
                ]}
              />
            ))}
          </View>

          {step === 0 ? (
            <View style={styles.step}>
              <View
                style={[
                  styles.icon,
                  { backgroundColor: withAlpha(colors.accent, 0.12) },
                ]}
              >
                <Icon
                  source="book-open-page-variant"
                  size={32}
                  color={colors.accent}
                />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>
                {t("Welcome to Zād al-Hudā")}
              </Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>
                {t(
                  "Read, listen, learn, and reflect—with Quran, Hadith, prayer tools, and daily remembrance in one calm experience.",
                )}
              </Text>
              <View
                style={[
                  styles.featureRow,
                  { backgroundColor: theme.colors.background },
                ]}
              >
                <Icon source="shield-check" size={20} color={colors.accent} />
                <Text style={[styles.featureText, { color: colors.text }]}>
                  {t("Private preferences stay on this device")}
                </Text>
              </View>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.step}>
              <Text style={[styles.title, { color: colors.text }]}>
                {t("Choose app language")}
              </Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>
                {t("You can change this later in Settings")}
              </Text>
              <View style={styles.options}>
                {[
                  { value: "en", label: t("English") },
                  { value: "pa", label: t("Pashto") },
                  { value: "da", label: t("Dari") },
                ].map((option) => (
                  <Pressable
                    key={option.value}
                    onPress={async () => {
                      await setLanguage(option.value);
                      await i18n.changeLanguage(option.value);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          language === option.value
                            ? withAlpha(colors.accent, 0.14)
                            : theme.colors.background,
                        borderColor:
                          language === option.value
                            ? colors.accent
                            : colors.border,
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: language === option.value }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            language === option.value
                              ? colors.accent
                              : colors.secondary,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.step}>
              <Text style={[styles.title, { color: colors.text }]}>
                {t("Choose appearance")}
              </Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>
                {t("Select the look that is comfortable for you")}
              </Text>
              <View style={styles.options}>
                {[
                  {
                    value: "light",
                    label: t("Light"),
                    icon: "white-balance-sunny",
                  },
                  {
                    value: "dark",
                    label: t("Dark"),
                    icon: "moon-waning-crescent",
                  },
                  {
                    value: "system",
                    label: t("System"),
                    icon: "theme-light-dark",
                  },
                ].map((option) => (
                  <Pressable
                    key={option.value}
                    onPress={() =>
                      setThemeMode(
                        option.value,
                        option.value === "system" && colorScheme === "dark",
                      )
                    }
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          themeMode === option.value
                            ? withAlpha(colors.accent, 0.14)
                            : theme.colors.background,
                        borderColor:
                          themeMode === option.value
                            ? colors.accent
                            : colors.border,
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{
                      selected: themeMode === option.value,
                    }}
                  >
                    <Icon
                      source={option.icon}
                      size={17}
                      color={
                        themeMode === option.value
                          ? colors.accent
                          : colors.secondary
                      }
                    />
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            themeMode === option.value
                              ? colors.accent
                              : colors.secondary,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.step}>
              <Text style={[styles.title, { color: colors.text }]}>
                {t("Set your daily listening goal")}
              </Text>
              <Text style={[styles.subtitle, { color: colors.secondary }]}>
                {t("Choose how many Quran verses you want to play each day")}
              </Text>
              <View style={styles.options}>
                {[5, 10, 20, 50].map((goal) => (
                  <Pressable
                    key={goal}
                    onPress={() => setGoalVerses(goal)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          goalVerses === goal
                            ? withAlpha(colors.accent, 0.14)
                            : theme.colors.background,
                        borderColor:
                          goalVerses === goal ? colors.accent : colors.border,
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: goalVerses === goal }}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color:
                            goalVerses === goal
                              ? colors.accent
                              : colors.secondary,
                        },
                      ]}
                    >
                      {goal} {t("Verses")}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.policyRow}>
                <Pressable
                  onPress={() =>
                    Alert.alert(
                      t("Terms of Use"),
                      t(
                        "Zād al-Hudā provides educational Quran and Islamic reference content. Verify religious rulings with qualified scholars. Use the app lawfully and do not misuse content or services.",
                      ),
                    )
                  }
                  hitSlop={8}
                >
                  <Text style={[styles.policyLink, { color: colors.accent }]}>
                    {t("Terms of Use")}
                  </Text>
                </Pressable>
                <Text style={{ color: colors.border }}>•</Text>
                <Pressable
                  onPress={() =>
                    Alert.alert(
                      t("Privacy Policy"),
                      t(
                        "Preferences, bookmarks, goals, and reading history are stored locally on this device. Location and notification permissions are used only for requested features. We do not sell personal information.",
                      ),
                    )
                  }
                  hitSlop={8}
                >
                  <Text style={[styles.policyLink, { color: colors.accent }]}>
                    {t("Privacy Policy")}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => setTermsAccepted((accepted) => !accepted)}
                style={styles.consentRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: termsAccepted }}
              >
                <Icon
                  source={
                    termsAccepted ? "checkbox-marked" : "checkbox-blank-outline"
                  }
                  size={22}
                  color={termsAccepted ? colors.accent : colors.secondary}
                />
                <Text style={[styles.consentText, { color: colors.secondary }]}>
                  {t("I have read and agree to the Terms of Use")}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setPrivacyAccepted((accepted) => !accepted)}
                style={styles.consentRow}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: privacyAccepted }}
              >
                <Icon
                  source={
                    privacyAccepted
                      ? "checkbox-marked"
                      : "checkbox-blank-outline"
                  }
                  size={22}
                  color={privacyAccepted ? colors.accent : colors.secondary}
                />
                <Text style={[styles.consentText, { color: colors.secondary }]}>
                  {t("I consent to the Privacy Policy and local data storage")}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.footer}>
            {step > 0 ? (
              <Pressable
                onPress={() => setStep((current) => Math.max(0, current - 1))}
                style={[styles.backButton, { borderColor: colors.border }]}
                accessibilityRole="button"
                accessibilityLabel={t("Back")}
              >
                <Icon source="arrow-left" size={20} color={colors.text} />
              </Pressable>
            ) : null}

            <Pressable
              onPress={() =>
                step < 3
                  ? setStep((current) => current + 1)
                  : finishOnboarding()
              }
              disabled={step === 3 && (!termsAccepted || !privacyAccepted)}
              style={[
                styles.primaryButton,
                {
                  backgroundColor:
                    step === 3 && (!termsAccepted || !privacyAccepted)
                      ? colors.border
                      : colors.accent,
                },
              ]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.primaryButtonText,
                  {
                    color:
                      step === 3 && (!termsAccepted || !privacyAccepted)
                        ? colors.secondary
                        : "#fff",
                  },
                ]}
              >
                {step === 3 ? t("Get Started") : t("Continue")}
              </Text>
            </Pressable>
          </View>
        </AnimatedModalSheet>
      </View>
    </Modal>
  );
};

export default OnboardingModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.48)",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
  },
  progress: {
    flexDirection: "row",
    alignSelf: "center",
    gap: 6,
  },
  progressDot: {
    width: 28,
    height: 4,
    borderRadius: 999,
  },
  step: {
    minHeight: 280,
    justifyContent: "center",
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  title: {
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 14,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 6,
  },
  featureRow: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 18,
  },
  featureText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 16,
  },
  chip: {
    flexGrow: 1,
    minWidth: 88,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  policyRow: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  policyLink: {
    fontSize: 12,
    fontWeight: "800",
  },
  consentRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  consentText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  footer: {
    position: "relative",
    width: "100%",
    alignItems: "center",
  },
  backButton: {
    position: "absolute",
    left: 0,
    zIndex: 2,
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButton: {
    width: "100%",
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: "800",
  },
});
