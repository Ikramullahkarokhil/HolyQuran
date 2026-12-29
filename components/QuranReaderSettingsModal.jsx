import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import Animated, { FadeInDown } from "react-native-reanimated";
import GeneralModal from "./GeneralModal";
import AnimatedSwitch from "./AnimatedSwitch";
import useReadingPreferencesStore from "./store/useReadingPreferencesStore";

const withAlpha = (color, alpha) => {
  if (typeof color !== "string" || !color.startsWith("#")) {
    return `rgba(37, 135, 216, ${alpha})`;
  }
  const raw = color.slice(1);
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((character) => character + character)
          .join("")
      : raw.length === 8
        ? raw.slice(0, 6)
        : raw;
  if (hex.length !== 6) return `rgba(37, 135, 216, ${alpha})`;
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
};

const Stepper = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  colors,
  rtl,
}) => (
  <View
    style={[
      styles.stepperRow,
      { flexDirection: rtl ? "row-reverse" : "row" },
    ]}
  >
    <Text
      style={[
        styles.stepperLabel,
        {
          color: colors.text,
          textAlign: rtl ? "right" : "left",
        },
      ]}
    >
      {label}
    </Text>
    <View style={styles.stepperControls}>
      <Pressable
        onPress={() => onChange(value - step)}
        disabled={value <= min}
        style={[
          styles.stepperButton,
          {
            backgroundColor: withAlpha(colors.outline, 0.08),
            opacity: value <= min ? 0.42 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
      >
        <Icon source="minus" size={18} color={colors.text} />
      </Pressable>
      <Text style={[styles.stepperValue, { color: colors.text }]}>{value}</Text>
      <Pressable
        onPress={() => onChange(value + step)}
        disabled={value >= max}
        style={[
          styles.stepperButton,
          {
            backgroundColor: withAlpha(colors.accent, 0.12),
            opacity: value >= max ? 0.42 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
      >
        <Icon source="plus" size={18} color={colors.accent} />
      </Pressable>
    </View>
  </View>
);

const QuranReaderSettingsModal = ({
  visible,
  onClose,
  showTajweed,
  onToggleTajweed,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const {
    arabicFontSize,
    translationFontSize,
    lineHeight,
    showArabic,
    showTranslation,
    showTafseer,
    setArabicFontSize,
    setTranslationFontSize,
    setLineHeight,
    setShowArabic,
    setShowTranslation,
    setShowTafseer,
  } = useReadingPreferencesStore();

  const [draft, setDraft] = useState({
    arabicFontSize,
    translationFontSize,
    lineHeight,
    showArabic,
    showTranslation,
    showTafseer,
  });
  const [draftTajweed, setDraftTajweed] = useState(showTajweed);


  const colors = useMemo(
    () => ({
      accent: theme.colors.progressColor || theme.colors.primary,
      text: theme.colors.textColor || theme.colors.onSurface,
      secondary: theme.colors.onSurfaceVariant,
      surface: theme.colors.surface,
      outline: theme.colors.outline || "#dfe3e8",
    }),
    [theme],
  );

  const applyAndClose = () => {
    setArabicFontSize(draft.arabicFontSize);
    setTranslationFontSize(draft.translationFontSize);
    setLineHeight(draft.lineHeight);
    setShowArabic(draft.showArabic);
    setShowTranslation(draft.showTranslation);
    setShowTafseer(draft.showTafseer);
    if (draftTajweed !== showTajweed) onToggleTajweed();
    onClose();
  };

  const resetDraft = () => {
    setDraft({
      arabicFontSize: 22,
      translationFontSize: 15,
      lineHeight: 24,
      showArabic: true,
      showTranslation: true,
      showTafseer: true,
    });
  };

  const toggles = [
    {
      label: t("Arabic text"),
      value: draft.showArabic,
      onChange: (value) =>
        setDraft((current) => ({ ...current, showArabic: value })),
      icon: "text",
    },
    {
      label: t("Tajweed highlights"),
      value: draftTajweed,
      onChange: setDraftTajweed,
      icon: "format-color-highlight",
    },
    {
      label: t("Translation"),
      value: draft.showTranslation,
      onChange: (value) =>
        setDraft((current) => ({ ...current, showTranslation: value })),
      icon: "translate",
    },
    {
      label: t("Tafsir"),
      value: draft.showTafseer,
      onChange: (value) =>
        setDraft((current) => ({ ...current, showTafseer: value })),
      icon: "text-box-search-outline",
    },
  ];

  return (
    <GeneralModal
      visible={visible}
      title={t("Reader settings")}
      description={t("Personalize text size, spacing, and display")}
      onClose={applyAndClose}
    >
      <Animated.ScrollView
        entering={FadeInDown.duration(220)}
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={[styles.section, { borderColor: colors.outline }]}>
          <Text style={[styles.sectionTitle, { color: colors.accent }]}>
            {t("Text")}
          </Text>
          <Stepper
            label={t("Arabic text")}
            value={draft.arabicFontSize}
            min={18}
            max={32}
            step={1}
            onChange={(value) =>
              setDraft((current) => ({ ...current, arabicFontSize: value }))
            }
            colors={colors}
          />
          <Stepper
            label={t("Translation text")}
            value={draft.translationFontSize}
            min={12}
            max={22}
            step={1}
            onChange={(value) =>
              setDraft((current) => ({
                ...current,
                translationFontSize: value,
              }))
            }
            colors={colors}
          />
          <Stepper
            label={t("Line height")}
            value={draft.lineHeight}
            min={20}
            max={36}
            step={1}
            onChange={(value) =>
              setDraft((current) => ({ ...current, lineHeight: value }))
            }
            colors={colors}
          />
        </View>

        <View style={styles.presetsRow}>
          {[
            {
              label: t("Compact"),
              arabicFontSize: 18,
              translationFontSize: 12,
              lineHeight: 20,
            },
            {
              label: t("Comfortable"),
              arabicFontSize: 22,
              translationFontSize: 15,
              lineHeight: 24,
            },
            {
              label: t("Relaxed"),
              arabicFontSize: 26,
              translationFontSize: 18,
              lineHeight: 30,
            },
          ].map((preset) => {
            const active =
              draft.arabicFontSize === preset.arabicFontSize &&
              draft.translationFontSize === preset.translationFontSize &&
              draft.lineHeight === preset.lineHeight;
            return (
              <Pressable
                key={preset.label}
                onPress={() =>
                  setDraft((current) => ({
                    ...current,
                    arabicFontSize: preset.arabicFontSize,
                    translationFontSize: preset.translationFontSize,
                    lineHeight: preset.lineHeight,
                  }))
                }
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active
                      ? withAlpha(colors.accent, 0.14)
                      : colors.surface,
                    borderColor: active ? colors.accent : colors.outline,
                  },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.presetText,
                    { color: active ? colors.accent : colors.secondary },
                  ]}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.section, { borderColor: colors.outline }]}>
          <Text style={[styles.sectionTitle, { color: colors.accent }]}>
            {t("Display")}
          </Text>
          {toggles.map((toggle) => (
            <Pressable
              key={toggle.label}
              onPress={() => toggle.onChange(!toggle.value)}
              style={[
                styles.toggleRow,
                { borderColor: colors.outline },
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: toggle.value }}
            >
              <View
                style={[
                  styles.toggleIcon,
                  { backgroundColor: withAlpha(colors.accent, 0.12) },
                ]}
              >
                <Icon source={toggle.icon} size={18} color={colors.accent} />
              </View>
              <Text style={[styles.toggleLabel, { color: colors.text }]}>
                {toggle.label}
              </Text>
              <AnimatedSwitch
                value={toggle.value}
                onChange={toggle.onChange}
                activeColor={colors.accent}
                inactiveColor={withAlpha(colors.outline, 0.18)}
                accessibilityLabel={toggle.label}
                disabled
              />
            </Pressable>
          ))}
        </View>

        <View style={styles.actionRow}>
          <Pressable
            onPress={resetDraft}
            style={[
              styles.resetButton,
              { backgroundColor: withAlpha(colors.accent, 0.1) },
            ]}
            accessibilityRole="button"
          >
            <Icon source="restore" size={17} color={colors.accent} />
            <Text style={[styles.resetText, { color: colors.accent }]}>
              {t("Reset")}
            </Text>
          </Pressable>
          <Pressable
            onPress={applyAndClose}
            style={[styles.doneButton, { backgroundColor: colors.accent }]}
            accessibilityRole="button"
          >
            <Icon source="check" size={18} color="#fff" />
            <Text style={styles.doneText}>{t("Done")}</Text>
          </Pressable>
        </View>
      </Animated.ScrollView>
    </GeneralModal>
  );
};

export default QuranReaderSettingsModal;

const styles = StyleSheet.create({
  content: {
    gap: 12,
    paddingBottom: 24,
  },
  section: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  stepperRow: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepperLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  stepperControls: {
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
  presetsRow: {
    flexDirection: "row",
    gap: 8,
  },
  presetChip: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  presetText: {
    fontSize: 12,
    fontWeight: "700",
  },
  toggleRow: {
    minHeight: 52,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
  },
  toggleIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleLabel: {
    flex: 1,
    marginHorizontal: 10,
    fontSize: 14,
    fontWeight: "600",
  },
  switch: {
    width: 44,
    height: 26,
    borderRadius: 13,
    justifyContent: "center",
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#fff",
  },
  switchThumbOn: {
    alignSelf: "flex-end",
    marginRight: 3,
  },
  switchThumbOff: {
    alignSelf: "flex-start",
    marginLeft: 3,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  resetButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  resetText: {
    fontSize: 13,
    fontWeight: "800",
  },
  doneButton: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  doneText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },
});
