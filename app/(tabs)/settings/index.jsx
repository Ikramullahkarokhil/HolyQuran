import React, { useCallback, useEffect, useMemo, useState, memo } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useColorScheme,
  Platform,
} from "react-native";
import { Icon, useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import {
  useQuranTranslationStore,
  useHadithTranslationStore,
  useAppLanguageStore,
} from "../../../components/store/store";
import useThemeStore from "../../../components/store/useThemeStore";
import { useReciterStore } from "../../../components/store/useReciterStore";
import { getReciterById } from "../../../components/reciters.js";
import {
  getTextAlignment,
  getWritingDirection,
  getFlexDirection,
} from "../../../components/utils/rtlUtils";
import { useRouter } from "expo-router";
import Animated from "react-native-reanimated";
import useReadingPreferencesStore from "../../../components/store/useReadingPreferencesStore";
import useQuranProgressStore from "../../../components/store/useQuranProgressStore";
import { motionEntering } from "../../../components/AnimationEngine";
import AnimatedSwitch from "../../../components/AnimatedSwitch";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ─── Shared alpha helper ────────────────────────────────────────────────────

const withAlpha = (color, alpha) => {
  if (!color || typeof color !== "string") {
    return `rgba(37, 135, 216, ${alpha})`;
  }
  if (color.startsWith("#")) {
    const raw = color.replace("#", "");
    const normalized =
      raw.length === 3
        ? raw
            .split("")
            .map((c) => c + c)
            .join("")
        : raw.length === 8
          ? raw.slice(0, 6)
          : raw;
    if (normalized.length !== 6) {
      return `rgba(37, 135, 216, ${alpha})`;
    }
    const r = Number.parseInt(normalized.slice(0, 2), 16);
    const g = Number.parseInt(normalized.slice(2, 4), 16);
    const b = Number.parseInt(normalized.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const lower = color.trim().toLowerCase();
  if (lower === "black") return `rgba(0,0,0,${alpha})`;
  if (lower === "white") return `rgba(255,255,255,${alpha})`;
  return `rgba(37, 135, 216, ${alpha})`;
};

const resolveReaderFontFamily = (value) => {
  if (!value || value === "System") return undefined;
  if (
    value === "Traditional Arabic Regular" ||
    value === "Traditional Naskh Regular" ||
    value === "KFGQPC Uthmanic Script HAFS Regular" ||
    value === "Amiri-Regular"
  ) {
    return value === "Amiri-Regular"
      ? "KFGQPC Uthmanic Script HAFS Regular"
      : value;
  }
  if (value === "serif") {
    return Platform.select({ ios: "Georgia", android: "serif" });
  }
  if (value === "sans-serif") {
    return Platform.select({ ios: "Avenir Next", android: "sans-serif" });
  }
  return value;
};

// ─── Radio chip group ───────────────────────────────────────────────────────

const RadioGroup = memo(
  ({
    options,
    selectedValue,
    onSelect,
    progressColor,
    textColor,
    inactiveTextColor,
    primaryColor,
    outlineColor,
    flexDir,
    textAlign,
    writingDir,
    isDarkTheme,
  }) => {
    return (
      <View
        style={[
          styles.radioRow,
          {
            flexDirection: flexDir,
            backgroundColor: withAlpha(outlineColor || "#000", 0.06),
          },
        ]}
      >
        {options.map((opt) => {
          const isSelected = selectedValue === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => onSelect(opt.value)}
              style={({ pressed }) => [
                styles.radioChip,
                isSelected
                  ? {
                      backgroundColor: withAlpha(progressColor, 0.14),
                      borderColor: progressColor,
                      borderWidth: StyleSheet.hairlineWidth * 2,
                    }
                  : {
                      backgroundColor: isDarkTheme
                        ? withAlpha(primaryColor, 0.18)
                        : "rgba(255,255,255,0.7)",
                      borderColor: "transparent",
                      borderWidth: StyleSheet.hairlineWidth * 2,
                    },
                pressed && { opacity: 0.88 },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={opt.label}
            >
              {opt.icon ? (
                <Icon
                  source={opt.icon}
                  size={18}
                  color={isSelected ? progressColor : inactiveTextColor}
                />
              ) : null}
              <Text
                style={[
                  styles.chipLabel,
                  {
                    color: isSelected ? progressColor : inactiveTextColor,
                    fontWeight: isSelected ? "700" : "500",
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
                numberOfLines={1}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  },
  (prev, next) =>
    prev.selectedValue === next.selectedValue &&
    prev.onSelect === next.onSelect &&
    prev.progressColor === next.progressColor &&
    prev.textColor === next.textColor &&
    prev.primaryColor === next.primaryColor &&
    prev.outlineColor === next.outlineColor &&
    prev.flexDir === next.flexDir &&
    prev.options === next.options,
);
RadioGroup.displayName = "RadioGroup";

// ─── Section header ─────────────────────────────────────────────────────────

const SectionHeader = memo(
  ({ icon, title, progressColor, flexDir, textAlign, writingDir }) => (
    <View style={[styles.sectionHeader, { flexDirection: flexDir }]}>
      <View
        style={[
          styles.sectionIconWrap,
          { backgroundColor: withAlpha(progressColor, 0.12) },
        ]}
      >
        <Icon source={icon} size={18} color={progressColor} />
      </View>
      <Text
        style={[
          styles.sectionTitle,
          {
            color: progressColor,
            textAlign,
            writingDirection: writingDir,
          },
        ]}
      >
        {title}
      </Text>
    </View>
  ),
  (prev, next) =>
    prev.icon === next.icon &&
    prev.title === next.title &&
    prev.progressColor === next.progressColor &&
    prev.flexDir === next.flexDir,
);
SectionHeader.displayName = "SectionHeader";

// ─── Setting card ───────────────────────────────────────────────────────────

const SettingCard = memo(
  ({
    icon,
    title,
    children,
    primaryColor,
    progressColor,
    textColor,
    outlineColor,
    flexDir,
    textAlign,
    writingDir,
    isDarkTheme,
  }) => (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isDarkTheme ? primaryColor : "#ffffff",
          borderColor: withAlpha(outlineColor || "#000", 0.08),
        },
      ]}
    >
      <View style={[styles.cardHeader, { flexDirection: flexDir }]}>
        <View
          style={[
            styles.cardIconWrap,
            { backgroundColor: withAlpha(progressColor, 0.12) },
          ]}
        >
          <Icon source={icon} size={18} color={progressColor} />
        </View>
        <Text
          style={[
            styles.cardTitle,
            {
              color: textColor,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {title}
        </Text>
      </View>
      {children}
    </View>
  ),
  (prev, next) =>
    prev.icon === next.icon &&
    prev.title === next.title &&
    prev.primaryColor === next.primaryColor &&
    prev.progressColor === next.progressColor &&
    prev.textColor === next.textColor &&
    prev.outlineColor === next.outlineColor &&
    prev.flexDir === next.flexDir &&
    prev.children === next.children,
);
SettingCard.displayName = "SettingCard";

// ─── Main ───────────────────────────────────────────────────────────────────

const Settings = () => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();

  const router = useRouter();

  const { translationLanguage, setTranslationLanguage } =
    useQuranTranslationStore();
  const {
    translationLanguage: hadithTranslationLanguage,
    setTranslationLanguage: setHadithTranslationLanguage,
  } = useHadithTranslationStore();
  const { themeMode, setThemeMode } = useThemeStore();
  const { language, setLanguage } = useAppLanguageStore();
  const { reciterId } = useReciterStore();
  const {
    arabicFontSize,
    translationFontSize,
    lineHeight,
    arabicFontFamily,
    translationFontFamily,
    showArabic,
    showTranslation,
    showTafseer,
    setArabicFontSize,
    setTranslationFontSize,
    setLineHeight,
    setArabicFontFamily,
    setTranslationFontFamily,
    setShowArabic,
    setShowTranslation,
    setShowTafseer,
    reset,
  } = useReadingPreferencesStore();
  const { goalVerses } = useQuranProgressStore();
  const [showTajweed, setShowTajweed] = useState(false);

  const currentReciter = useMemo(() => getReciterById(reciterId), [reciterId]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem("surah_details_tajweed_visibility")
      .then((stored) => {
        if (active) setShowTajweed(stored === "true");
      })
      .catch(() => {
        if (active) setShowTajweed(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggleTajweed = useCallback(() => {
    setShowTajweed((current) => {
      const next = !current;
      AsyncStorage.setItem(
        "surah_details_tajweed_visibility",
        String(next),
      ).catch(() => {});
      return next;
    });
  }, []);

  const handleResetReader = useCallback(() => {
    reset();
    setShowTajweed(true);
    AsyncStorage.setItem(
      "surah_details_tajweed_visibility",
      "true",
    ).catch(() => {});
  }, [reset]);

  const colorScheme = useColorScheme();
  const progressColor = theme.colors.progressColor;
  const textColor = theme.colors.textColor || theme.colors.onSurface;
  const inactiveTextColor =
    theme.colors.inactiveColor ||
    (theme.dark ? "rgba(255,255,255,0.72)" : withAlpha(textColor, 0.72));
  const primaryColor = theme.colors.surface || theme.colors.primary;
  const backgroundColor = theme.colors.background;
  const outlineColor = theme.colors.outline || theme.colors.outlineVariant;

  const flexDir = getFlexDirection(language);
  const textAlign = getTextAlignment(language);
  const writingDir = getWritingDirection(language);

  const appLanguages = useMemo(
    () => [
      { label: t("English"), value: "en", icon: "translate" },
      { label: t("Pashto"), value: "pa", icon: "web" },
      { label: t("Dari"), value: "da", icon: "script-text" },
    ],
    [t],
  );

  const quranLanguages = useMemo(
    () => [
      { label: t("English"), value: "english", icon: "book-open-page-variant" },
      { label: t("Pashto"), value: "pashto", icon: "web" },
      { label: t("Dari"), value: "dari", icon: "translate" },
    ],
    [t],
  );

  const hadithLanguages = useMemo(
    () => [
      { label: t("English"), value: "english", icon: "book-open-variant" },
      { label: t("Arabic"), value: "arabic", icon: "script-text" },
    ],
    [t],
  );

  const themeOptions = useMemo(
    () => [
      { label: t("System"), value: "system", icon: "theme-light-dark" },
      { label: t("Light"), value: "light", icon: "white-balance-sunny" },
      { label: t("Dark"), value: "dark", icon: "moon-waning-crescent" },
    ],
    [t],
  );

  const handleAppLanguage = useCallback(
    async (value) => {
      await setLanguage(value);
      i18n.changeLanguage(value);
    },
    [setLanguage, i18n],
  );

  const handleQuranLanguage = useCallback(
    (value) => {
      setTranslationLanguage(value);
    },
    [setTranslationLanguage],
  );

  const handleHadithLanguage = useCallback(
    (value) => {
      setHadithTranslationLanguage(value);
    },
    [setHadithTranslationLanguage],
  );

  const handleTheme = useCallback(
    async (value) => {
      if (value === "system") {
        await setThemeMode("system", colorScheme === "dark");
      } else {
        await setThemeMode(value);
      }
    },
    [setThemeMode, colorScheme],
  );

  const sharedRadioProps = useMemo(
    () => ({
      progressColor,
      textColor,
      inactiveTextColor,
      primaryColor,
      outlineColor,
      flexDir,
      textAlign,
      writingDir,
      isDarkTheme: theme.dark,
    }),
    [
      progressColor,
      textColor,
      inactiveTextColor,
      primaryColor,
      outlineColor,
      flexDir,
      textAlign,
      writingDir,
      theme.dark,
    ],
  );

  const sharedCardProps = useMemo(
    () => ({
      primaryColor,
      progressColor,
      textColor,
      outlineColor,
      flexDir,
      textAlign,
      writingDir,
      isDarkTheme: theme.dark,
    }),
    [
      primaryColor,
      progressColor,
      textColor,
      outlineColor,
      flexDir,
      textAlign,
      writingDir,
      theme.dark,
    ],
  );

  return (
    <Animated.ScrollView
        style={[styles.root, { backgroundColor }]}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      entering={motionEntering("fadeDown", 0)}
    >
      {/* Audio Settings */}
      <View style={styles.section}>
        <SectionHeader
          icon="account-voice"
          title={t("Audio Settings")}
          progressColor={progressColor}
          flexDir={flexDir}
          textAlign={textAlign}
          writingDir={writingDir}
        />

        <SettingCard
          icon="account-music"
          title={t("Default Reciter")}
          {...sharedCardProps}
        >
          <Pressable
            onPress={() => router.push("/ReciterSelect")}
            android_ripple={{
              color: withAlpha(progressColor, 0.16),
              borderless: false,
            }}
            style={({ pressed }) => [
              styles.navRow,
              {
                flexDirection: flexDir,
                backgroundColor: withAlpha(outlineColor || "#000", 0.06),
              },
              pressed && {
                opacity: 0.78,
                transform: [{ scale: 0.985 }],
                backgroundColor: withAlpha(progressColor, 0.1),
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${t("Default Reciter")}: ${currentReciter?.name || "Alafasy"}`}
          >
            <View style={styles.navRowContent}>
              <Text
                style={[
                  styles.navRowTitle,
                  {
                    color: textColor,
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
              >
                {currentReciter?.name || "Alafasy"}
              </Text>
              <Text
                style={[
                  styles.navRowSubtitle,
                  {
                    color: inactiveTextColor,
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
              >
                {currentReciter?.bitrate || "128kbps"}
              </Text>
            </View>
            <Icon
              source={
                flexDir === "row-reverse" ? "chevron-left" : "chevron-right"
              }
              size={22}
              color={withAlpha(textColor, 0.5)}
            />
          </Pressable>
        </SettingCard>
      </View>

      {/* Language */}
      <View style={styles.section}>
        <SectionHeader
          icon="translate"
          title={t("Language Settings")}
          progressColor={progressColor}
          flexDir={flexDir}
          textAlign={textAlign}
          writingDir={writingDir}
        />

        <SettingCard
          icon="earth"
          title={t("App Language")}
          {...sharedCardProps}
        >
          <RadioGroup
            options={appLanguages}
            selectedValue={language}
            onSelect={handleAppLanguage}
            {...sharedRadioProps}
          />
        </SettingCard>

        <SettingCard
          icon="book-open-variant"
          title={t("Quran Translation")}
          {...sharedCardProps}
        >
          <RadioGroup
            options={quranLanguages}
            selectedValue={translationLanguage}
            onSelect={handleQuranLanguage}
            {...sharedRadioProps}
          />
        </SettingCard>

        <SettingCard
          icon="book-open-page-variant"
          title={t("Hadith Translation")}
          {...sharedCardProps}
        >
          <RadioGroup
            options={hadithLanguages}
            selectedValue={hadithTranslationLanguage}
            onSelect={handleHadithLanguage}
            {...sharedRadioProps}
          />
        </SettingCard>
      </View>

      {/* Appearance */}
      <View style={styles.section}>
        <SectionHeader
          icon="palette"
          title={t("Appearance")}
          progressColor={progressColor}
          flexDir={flexDir}
          textAlign={textAlign}
          writingDir={writingDir}
        />

        <SettingCard
          icon="theme-light-dark"
          title={t("Theme")}
          {...sharedCardProps}
        >
          <RadioGroup
            options={themeOptions}
            selectedValue={themeMode}
            onSelect={handleTheme}
            {...sharedRadioProps}
          />
        </SettingCard>
      </View>

      {/* Reading & Goals */}
      <View style={styles.section}>
        <SectionHeader
          icon="book-open-page-variant"
          title={t("Reading & Goals")}
          progressColor={progressColor}
          flexDir={flexDir}
          textAlign={textAlign}
          writingDir={writingDir}
        />

        <SettingCard
          icon="format-size"
          title={t("Quran Reader")}
          {...sharedCardProps}
        >
          <View
            style={[
              styles.readerFontPreview,
              {
                backgroundColor: withAlpha(progressColor, 0.055),
                borderColor: withAlpha(progressColor, 0.16),
              },
            ]}
          >
            <Text
              style={[
                styles.readerFontPreviewArabic,
                {
                  color: textColor,
                  fontSize: arabicFontSize,
                  lineHeight: arabicFontSize * 1.72,
                  fontFamily: resolveReaderFontFamily(arabicFontFamily),
                },
              ]}
            >
              بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ
            </Text>
            {showTranslation ? (
              <Text
                style={[
                  styles.readerFontPreviewTranslation,
                  {
                    color: inactiveTextColor,
                    fontSize: translationFontSize,
                    lineHeight,
                    textAlign,
                    writingDirection: writingDir,
                    fontFamily: resolveReaderFontFamily(translationFontFamily),
                  },
                ]}
              >
                In the name of Allah, the Most Merciful
              </Text>
            ) : null}
          </View>

          <View style={styles.readerPresetRow}>
            {[
              { label: t("Compact"), arabicFontSize: 18, translationFontSize: 12, lineHeight: 20 },
              { label: t("Comfortable"), arabicFontSize: 22, translationFontSize: 15, lineHeight: 24 },
              { label: t("Relaxed"), arabicFontSize: 26, translationFontSize: 18, lineHeight: 30 },
            ].map((preset) => {
              const active =
                arabicFontSize === preset.arabicFontSize &&
                translationFontSize === preset.translationFontSize &&
                lineHeight === preset.lineHeight;
              return (
                <Pressable
                  key={preset.label}
                  onPress={() => {
                    setArabicFontSize(preset.arabicFontSize);
                    setTranslationFontSize(preset.translationFontSize);
                    setLineHeight(preset.lineHeight);
                  }}
                  style={[
                    styles.readerPresetChip,
                    {
                      backgroundColor: active
                        ? withAlpha(progressColor, 0.14)
                        : withAlpha(outlineColor, 0.08),
                      borderColor: active
                        ? progressColor
                        : withAlpha(outlineColor, 0.12),
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.readerPresetText,
                      { color: active ? progressColor : textColor },
                    ]}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {[
            { label: t("Arabic text"), value: arabicFontSize, step: 1, onChange: setArabicFontSize, min: 18, max: 32 },
            { label: t("Translation text"), value: translationFontSize, step: 1, onChange: setTranslationFontSize, min: 12, max: 22 },
            { label: t("Line height"), value: lineHeight, step: 1, onChange: setLineHeight, min: 20, max: 36 },
          ].map((control) => (
            <View
              key={control.label}
              style={[styles.stepperRow, { flexDirection: flexDir }]}
            >
              <Text
                style={[
                  styles.stepperLabel,
                  {
                    color: textColor,
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
              >
                {control.label}
              </Text>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => control.onChange(control.value - control.step)}
                  disabled={control.value <= control.min}
                  style={[
                    styles.stepperButton,
                    {
                      backgroundColor: withAlpha(outlineColor, 0.08),
                      opacity: control.value <= control.min ? 0.45 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease ${control.label}`}
                >
                  <Icon source="minus" size={18} color={textColor} />
                </Pressable>
                <Text style={[styles.stepperValue, { color: textColor }]}>
                  {control.value}
                </Text>
                <Pressable
                  onPress={() => control.onChange(control.value + control.step)}
                  disabled={control.value >= control.max}
                  style={[
                    styles.stepperButton,
                    {
                      backgroundColor: withAlpha(progressColor, 0.12),
                      opacity: control.value >= control.max ? 0.45 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase ${control.label}`}
                >
                  <Icon source="plus" size={18} color={progressColor} />
                </Pressable>
              </View>
            </View>
          ))}

          <View style={styles.readerFontSection}>
            <Text
              style={[
                styles.readerFontLabel,
                { color: textColor, textAlign, writingDirection: writingDir },
              ]}
            >
              {t("Arabic font")}
            </Text>
            <View style={styles.readerFontGrid}>
              {[
                { label: "Uthmanic Hafs", value: "KFGQPC Uthmanic Script HAFS Regular", sample: "بِسْمِ الله" },
                { label: "Traditional Arabic", value: "Traditional Arabic Regular", sample: "بِسْمِ الله" },
                { label: "Traditional Naskh", value: "Traditional Naskh Regular", sample: "بِسْمِ الله" },
              ].map((font) => {
                const active = arabicFontFamily === font.value;
                return (
                  <Pressable
                    key={font.value}
                    onPress={() => setArabicFontFamily(font.value)}
                    style={[
                      styles.readerFontChoice,
                      {
                        backgroundColor: active
                          ? withAlpha(progressColor, 0.14)
                          : withAlpha(outlineColor, 0.06),
                        borderColor: active
                          ? progressColor
                          : withAlpha(outlineColor, 0.12),
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        styles.readerArabicFontSample,
                        {
                          color: textColor,
                          fontFamily: resolveReaderFontFamily(font.value),
                          fontWeight:
                            font.value === "KFGQPC Uthmanic Script HAFS Regular"
                              ? "700"
                              : font.value === "Traditional Naskh Regular"
                                ? "600"
                                : "500",
                          letterSpacing:
                            font.value === "KFGQPC Uthmanic Script HAFS Regular"
                              ? 0.2
                              : 0,
                        },
                      ]}
                    >
                      {font.sample}
                    </Text>
                    <Text
                      style={[
                        styles.readerFontChoiceLabel,
                        { color: active ? progressColor : inactiveTextColor },
                      ]}
                    >
                      {font.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.readerFontSection}>
            <Text
              style={[
                styles.readerFontLabel,
                { color: textColor, textAlign, writingDirection: writingDir },
              ]}
            >
              {t("Translation font")}
            </Text>
            <View style={styles.readerFontGrid}>
              {[
                { label: "System", value: "System", sample: "In the name of Allah" },
                { label: "Noto Serif", value: "serif", sample: "In the name of Allah" },
                { label: "Sans", value: "sans-serif", sample: "In the name of Allah" },
              ].map((font) => {
                const active = translationFontFamily === font.value;
                return (
                  <Pressable
                    key={font.value}
                    onPress={() => setTranslationFontFamily(font.value)}
                    style={[
                      styles.readerFontChoice,
                      {
                        backgroundColor: active
                          ? withAlpha(progressColor, 0.14)
                          : withAlpha(outlineColor, 0.06),
                        borderColor: active
                          ? progressColor
                          : withAlpha(outlineColor, 0.12),
                      },
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.readerTranslationFontSample,
                        {
                          color: textColor,
                          fontFamily: resolveReaderFontFamily(font.value),
                          fontWeight:
                            font.value === "System"
                              ? "700"
                              : font.value === "serif"
                                ? "500"
                                : "400",
                          letterSpacing:
                            font.value === "sans-serif" ? 0.15 : 0,
                          writingDirection: "ltr",
                          textAlign: "center",
                        },
                      ]}
                    >
                      {font.sample}
                    </Text>
                    <Text
                      style={[
                        styles.readerFontChoiceLabel,
                        { color: active ? progressColor : inactiveTextColor },
                      ]}
                    >
                      {font.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {[
            { label: t("Show Arabic text"), value: showArabic, onChange: setShowArabic, icon: "text" },
            { label: t("Show translation"), value: showTranslation, onChange: setShowTranslation, icon: "translate" },
            { label: t("Show tafsir"), value: showTafseer, onChange: setShowTafseer, icon: "text-box-search-outline" },
            { label: t("Tajweed highlights"), value: showTajweed, onChange: handleToggleTajweed, icon: "format-color-highlight" },
          ].map((toggle) => (
            <Pressable
              key={toggle.label}
              onPress={() => toggle.onChange(!toggle.value)}
              style={[styles.readerToggleRow, { flexDirection: flexDir }]}
              accessibilityRole="switch"
              accessibilityState={{ checked: toggle.value }}
            >
              <View
                style={[
                  styles.readerToggleIcon,
                  { backgroundColor: withAlpha(progressColor, 0.12) },
                ]}
              >
                <Icon source={toggle.icon} size={18} color={progressColor} />
              </View>
              <Text
                style={[
                  styles.readerToggleLabel,
                  {
                    color: textColor,
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
              >
                {toggle.label}
              </Text>
              <AnimatedSwitch
                value={toggle.value}
                onChange={toggle.onChange}
                activeColor={progressColor}
                inactiveColor={withAlpha(outlineColor, 0.18)}
                accessibilityLabel={toggle.label}
                disabled
              />
            </Pressable>
          ))}

          <Pressable
            onPress={handleResetReader}
            style={[
              styles.resetPreferences,
              { backgroundColor: withAlpha(progressColor, 0.1) },
            ]}
            accessibilityRole="button"
          >
            <Icon source="restore" size={17} color={progressColor} />
            <Text style={[styles.resetPreferencesText, { color: progressColor }]}>
              {t("Reset reader settings")}
            </Text>
          </Pressable>
        </SettingCard>

        <SettingCard
          icon="target"
          title={t("Daily listening goal")}
          {...sharedCardProps}
        >
          <Pressable
            onPress={() => router.navigate("/DailyListening")}
            style={[
              styles.navRow,
              {
                flexDirection: flexDir,
                backgroundColor: withAlpha(outlineColor || "#000", 0.06),
              },
            ]}
            accessibilityRole="button"
          >
            <View style={styles.navRowContent}>
              <Text
                style={[
                  styles.navRowTitle,
                  { color: textColor, textAlign, writingDirection: writingDir },
                ]}
              >
                {goalVerses} {t("Verses")}
              </Text>
              <Text
                style={[
                  styles.navRowSubtitle,
                  { color: inactiveTextColor, textAlign, writingDirection: writingDir },
                ]}
              >
                {t("Change target and view listening progress")}
              </Text>
            </View>
            <Icon
              source={flexDir === "row-reverse" ? "chevron-left" : "chevron-right"}
              size={22}
              color={withAlpha(textColor, 0.5)}
            />
          </Pressable>
        </SettingCard>
      </View>

      <View style={styles.section}>
        <SectionHeader
          icon="shield-lock-outline"
          title={t("Data & Privacy")}
          progressColor={progressColor}
          flexDir={flexDir}
          textAlign={textAlign}
          writingDir={writingDir}
        />
        <SettingCard
          icon="backup-restore"
          title={t("Backup & Restore")}
          {...sharedCardProps}
        >
          <Pressable
            onPress={() => router.push("/BackupRestore")}
            style={[
              styles.navRow,
              {
                flexDirection: flexDir,
                backgroundColor: withAlpha(outlineColor || "#000", 0.06),
              },
            ]}
            accessibilityRole="button"
          >
            <View style={styles.navRowContent}>
              <Text
                style={[
                  styles.navRowTitle,
                  { color: textColor, textAlign, writingDirection: writingDir },
                ]}
              >
                {t("Manage app backups")}
              </Text>
              <Text
                style={[
                  styles.navRowSubtitle,
                  { color: inactiveTextColor, textAlign, writingDirection: writingDir },
                ]}
              >
                {t("Save or restore preferences, bookmarks, progress, and audio")}
              </Text>
            </View>
            <Icon
              source={flexDir === "row-reverse" ? "chevron-left" : "chevron-right"}
              size={22}
              color={withAlpha(textColor, 0.5)}
            />
          </Pressable>
        </SettingCard>
      </View>
    </Animated.ScrollView>
  );
};

export default Settings;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 28,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 10,
  },
  sectionIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  card: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 10,
  },
  cardIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.15,
  },
  radioRow: {
    flexDirection: "row",
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  radioChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: 10,
    minHeight: 46,
  },
  chipLabel: {
    fontSize: 13.5,
    letterSpacing: 0.15,
  },
  navRow: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "space-between",
  },
  navRowContent: {
    flex: 1,
    gap: 2,
  },
  navRowTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  navRowSubtitle: {
    fontSize: 12,
  },
  stepperRow: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepperLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepperButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperValue: {
    minWidth: 28,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "800",
  },
  resetPreferences: {
    marginTop: 8,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  resetPreferencesText: {
    fontSize: 13,
    fontWeight: "800",
  },
  readerToggleRow: {
    minHeight: 52,
    alignItems: "center",
  },
  readerToggleIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  readerToggleLabel: {
    flex: 1,
    marginHorizontal: 10,
    fontSize: 14,
    fontWeight: "600",
  },
  readerSwitch: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
  },
  readerSwitchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#ffffff",
  },
  readerSwitchThumbOn: {
    alignSelf: "flex-end",
    marginRight: 3,
  },
  readerSwitchThumbOff: {
    alignSelf: "flex-start",
    marginLeft: 3,
  },
  goalChips: {
    gap: 8,
    paddingRight: 4,
  },
  goalChip: {
    minWidth: 82,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  goalChipText: {
    fontSize: 13,
    fontWeight: "800",
  },
  readerFontSection: {
    marginTop: 8,
    marginBottom: 12,
  },
  readerFontLabel: {
    width: "100%",
    marginBottom: 10,
    fontSize: 14,
    fontWeight: "700",
  },
  readerFontPreview: {
    minHeight: 128,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  readerFontPreviewArabic: {
    textAlign: "right",
    writingDirection: "rtl",
  },
  readerFontPreviewTranslation: {
    marginTop: 8,
  },
  readerFontGrid: {
    flexDirection: "column",
    gap: 8,
  },
  readerFontChoice: {
    width: "100%",
    minHeight: 104,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  readerArabicFontSample: {
    fontSize: 24,
    lineHeight: 36,
  },
  readerTranslationFontSample: {
    fontSize: 15,
    lineHeight: 22,
  },
  readerFontChoiceLabel: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "800",
  },
  readerPresetRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  readerPresetChip: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  readerPresetText: {
    fontSize: 12,
    fontWeight: "800",
  },
});
