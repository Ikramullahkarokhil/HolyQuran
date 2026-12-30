import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import Animated from "react-native-reanimated";
import { motionEntering } from "./AnimationEngine";
import GeneralModal from "./GeneralModal";
import AnimatedSwitch from "./AnimatedSwitch";
import useReadingPreferencesStore from "./store/useReadingPreferencesStore";
import { getTextAlignment, getWritingDirection } from "./utils/rtlUtils";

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
    <View style={styles.stepperLabelBlock}>
      <Text
        numberOfLines={1}
        style={[
          styles.stepperLabel,
          { color: colors.text, textAlign: rtl ? "right" : "left" },
        ]}
      >
        {label}
      </Text>
      <Text style={[styles.stepperRange, { color: colors.secondary }]}>
        {min}–{max}
      </Text>
    </View>
    <View
      style={[
        styles.stepperControls,
        { flexDirection: rtl ? "row-reverse" : "row" },
      ]}
    >
      <Pressable
        onPress={() => onChange(value - step)}
        disabled={value <= min}
        style={[
          styles.stepperButton,
          {
            backgroundColor: colors.control,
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
  const { t, i18n } = useTranslation();
  const writingDirection = getWritingDirection(i18n.language);
  const rtl = writingDirection === "rtl";
  const textAlign = getTextAlignment(i18n.language);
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
  } = useReadingPreferencesStore();

  const [draft, setDraft] = useState({
    arabicFontSize,
    translationFontSize,
    lineHeight,
    arabicFontFamily,
    translationFontFamily,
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
      control: theme.dark
        ? "rgba(255,255,255,0.07)"
        : "rgba(17,17,17,0.045)",
      preview: theme.dark
        ? "rgba(255,255,255,0.045)"
        : "rgba(37,135,216,0.045)",
    }),
    [theme],
  );

  const applyAndClose = () => {
    setArabicFontSize(draft.arabicFontSize);
    setTranslationFontSize(draft.translationFontSize);
    setLineHeight(draft.lineHeight);
    setArabicFontFamily(draft.arabicFontFamily);
    setTranslationFontFamily(draft.translationFontFamily);
    setShowArabic(draft.showArabic);
    setShowTranslation(draft.showTranslation);
    setShowTafseer(draft.showTafseer);
    if (draftTajweed !== showTajweed) onToggleTajweed();
    onClose();
  };

  const discardAndClose = () => {
    setDraft({
      arabicFontSize,
      translationFontSize,
      lineHeight,
      showArabic,
      showTranslation,
      showTafseer,
    });
    setDraftTajweed(showTajweed);
    onClose();
  };

  const resetDraft = () => {
    setDraft({
      arabicFontSize: 22,
      translationFontSize: 15,
      lineHeight: 24,
      arabicFontFamily: "KFGQPC Uthmanic Script HAFS Regular",
      translationFontFamily: "System",
      showArabic: true,
      showTranslation: true,
      showTafseer: true,
    });
    setDraftTajweed(true);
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
      onClose={discardAndClose}
      writingDirection={writingDirection}
    >
      <Animated.ScrollView
        entering={motionEntering("fadeDown", 0)}
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View
          style={[
            styles.previewCard,
            {
              backgroundColor: colors.preview,
              borderColor: withAlpha(colors.accent, 0.12),
            },
          ]}
        >
          {draft.showArabic ? (
            <Text
              style={[
                styles.previewArabic,
                {
                  color: colors.text,
                  fontSize: draft.arabicFontSize,
                  lineHeight: draft.lineHeight + 8,
                  fontFamily:
                    draft.arabicFontFamily === "System"
                      ? undefined
                      : draft.arabicFontFamily,
                  writingDirection: "rtl",
                  textAlign: "right",
                },
              ]}
            >
              بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ
            </Text>
          ) : null}
          {draft.showTranslation ? (
            <Text
              style={[
                styles.previewTranslation,
                {
                  color: colors.secondary,
                  fontSize: draft.translationFontSize,
                  lineHeight: draft.lineHeight,
                  fontFamily:
                    draft.translationFontFamily === "System"
                      ? undefined
                      : draft.translationFontFamily,
                  textAlign,
                  writingDirection,
                },
              ]}
            >
              {t("Translation")}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.presetContainer,
            { backgroundColor: colors.control, flexDirection: rtl ? "row-reverse" : "row" },
          ]}
        >
          {[
            { label: t("Compact"), arabicFontSize: 18, translationFontSize: 12, lineHeight: 20 },
            { label: t("Comfortable"), arabicFontSize: 22, translationFontSize: 15, lineHeight: 24 },
            { label: t("Relaxed"), arabicFontSize: 26, translationFontSize: 18, lineHeight: 30 },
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
                  active && {
                    backgroundColor: colors.surface,
                    borderColor: withAlpha(colors.accent, 0.28),
                  },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <Text
                  numberOfLines={1}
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

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.secondary, textAlign, writingDirection },
            ]}
          >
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
            rtl={rtl}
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
            rtl={rtl}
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
            rtl={rtl}
          />
          <View style={styles.fontBlock}>
            <Text
              style={[
                styles.fontLabel,
                { color: colors.text, textAlign, writingDirection },
              ]}
            >
              {t("Arabic font")}
            </Text>
            <View style={[styles.fontOptions, { flexDirection: rtl ? "row-reverse" : "row" }]}>
              {[
                { label: t("Uthmanic Hafs"), value: "KFGQPC Uthmanic Script HAFS Regular" },
                { label: t("Traditional Arabic"), value: "Traditional Arabic Regular" },
                { label: t("Traditional Naskh"), value: "Traditional Naskh Regular" },
              ].map((font) => {
                const active = draft.arabicFontFamily === font.value;
                return (
                  <Pressable
                    key={font.value}
                    onPress={() =>
                      setDraft((current) => ({
                        ...current,
                        arabicFontFamily: font.value,
                      }))
                    }
                    style={[
                      styles.fontOption,
                      {
                        borderColor: active
                          ? colors.accent
                          : colors.outline,
                        backgroundColor: active
                          ? withAlpha(colors.accent, 0.12)
                          : colors.control,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.fontOptionText,
                        { color: active ? colors.accent : colors.secondary },
                      ]}
                    >
                      {font.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={styles.fontBlock}>
            <Text
              style={[
                styles.fontLabel,
                { color: colors.text, textAlign, writingDirection },
              ]}
            >
              {t("Translation font")}
            </Text>
            <View style={[styles.fontOptions, { flexDirection: rtl ? "row-reverse" : "row" }]}>
              {[
                { label: t("System"), value: "System" },
                { label: t("Serif"), value: "serif" },
                { label: t("Sans serif"), value: "sans-serif" },
              ].map((font) => {
                const active = draft.translationFontFamily === font.value;
                return (
                  <Pressable
                    key={font.value}
                    onPress={() =>
                      setDraft((current) => ({
                        ...current,
                        translationFontFamily: font.value,
                      }))
                    }
                    style={[
                      styles.fontOption,
                      {
                        borderColor: active
                          ? colors.accent
                          : colors.outline,
                        backgroundColor: active
                          ? withAlpha(colors.accent, 0.12)
                          : colors.control,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.fontOptionText,
                        { color: active ? colors.accent : colors.secondary },
                      ]}
                    >
                      {font.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Text
            style={[
              styles.sectionTitle,
              { color: colors.secondary, textAlign, writingDirection },
            ]}
          >
            {t("Display")}
          </Text>
          {toggles.map((toggle) => (
            <Pressable
              key={toggle.label}
              onPress={() => toggle.onChange(!toggle.value)}
              style={[
                styles.toggleRow,
                {
                  borderColor: colors.outline,
                  flexDirection: rtl ? "row-reverse" : "row",
                },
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
              <Text
                style={[
                  styles.toggleLabel,
                  { color: colors.text, textAlign, writingDirection },
                ]}
              >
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
    gap: 10,
    paddingTop: 12,
    paddingBottom: 18,
  },
  previewCard: {
    minHeight: 112,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: "center",
  },
  previewArabic: {
    fontWeight: "700",
  },
  previewTranslation: {
    marginTop: 6,
    fontWeight: "500",
  },
  presetContainer: {
    minHeight: 48,
    borderRadius: 14,
    padding: 4,
  },
  presetChip: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  presetText: {
    fontSize: 12,
    fontWeight: "800",
  },
  section: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  stepperRow: {
    minHeight: 58,
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepperLabelBlock: {
    flex: 1,
  },
  stepperLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  stepperRange: {
    marginTop: 2,
    fontSize: 11,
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
    minWidth: 34,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "800",
  },
  fontBlock: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  fontLabel: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  fontOptions: {
    gap: 8,
  },
  fontOption: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fontOptionText: {
    fontSize: 12,
    fontWeight: "700",
  },
  toggleRow: {
    minHeight: 54,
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
    fontWeight: "700",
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
