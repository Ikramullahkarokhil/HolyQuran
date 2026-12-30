import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeOut,
  Layout,
} from "react-native-reanimated";
import { useRouter } from "expo-router";
import { Icon, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { motionEntering } from "../../components/AnimationEngine";
import FloatingLanguagePickerModal from "../../components/FloatingLanguagePickerModal";
import companionsData from "../../assets/suhaba/ashara_mubashara_individual.json";
import englishStrings from "../../locales/en.json";
import pashtoStrings from "../../locales/pa.json";
import dariStrings from "../../locales/da.json";
import {
  getFlexDirection,
  getTextAlignment,
  getWritingDirection,
  isRTL,
} from "../../components/utils/rtlUtils";

const UI_STRINGS = {
  english: englishStrings,
  pashto: pashtoStrings,
  dari: dariStrings,
  arabic: {
    learn: "تعلّم",
    "Go back": "رجوع",
    "Ten Promised Companions": "العشرة المبشرون بالجنة",
    "Learn the stories of the ten companions promised Paradise.":
      "تعرّف على قصص الصحابة العشرة الذين بُشّروا بالجنة.",
    companions: "صحابة",
    "Meet the companions": "تعرّف على الصحابة",
    "Tap a companion to read more": "اضغط على اسم الصحابي لقراءة المزيد",
    "Select translation language": "اختر لغة الترجمة",
    English: "الإنجليزية",
    Pashto: "البشتو",
    Dari: "الدَّرِيَّة",
    Arabic: "العربية",
    "Full name": "الاسم الكامل",
    About: "نبذة",
    Sources: "المصادر",
    "Main hadith reference": "الحديث المرجعي",
    Introduction: "مقدمة",
    Notes: "ملاحظات",
    Glossary: "المصطلحات",
    Reference: "المرجع",
    Grading: "درجة الحديث",
  },
};

const LANGUAGE_PREFERENCE_KEY = "ashara_mubashara_translation_language";
const SUPPORTED_LANGUAGES = ["english", "pashto", "dari", "arabic"];

const AsharaMubashara = () => {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selectedLanguage, setSelectedLanguage] = useState("pashto");
  const userSelectedLanguage = useRef(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const contentLanguage = selectedLanguage;
  const rtl = isRTL(contentLanguage);
  const textAlign = getTextAlignment(contentLanguage);
  const writingDirection = getWritingDirection(contentLanguage);
  const flexDirection = getFlexDirection(contentLanguage);
  const [expandedId, setExpandedId] = useState(null);
  const accent = theme.colors.progressColor || theme.colors.primary;
  const strings = UI_STRINGS[contentLanguage] || englishStrings;
  const pageText = (key) => strings[key] || englishStrings[key] || key;
  const translationOptions = [
    { label: pageText("English"), value: "english", icon: "translate" },
    { label: pageText("Pashto"), value: "pashto", icon: "translate" },
    { label: pageText("Dari"), value: "dari", icon: "translate" },
    { label: pageText("Arabic"), value: "arabic", icon: "translate" },
  ];
  const selectedLanguageLabel =
    translationOptions.find((option) => option.value === contentLanguage)
      ?.label || pageText("English");

  useEffect(() => {
    let active = true;

    const loadLanguagePreference = async () => {
      try {
        const savedLanguage = await AsyncStorage.getItem(
          LANGUAGE_PREFERENCE_KEY,
        );
        if (!active || userSelectedLanguage.current || !savedLanguage) return;

        if (SUPPORTED_LANGUAGES.includes(savedLanguage)) {
          setSelectedLanguage(savedLanguage);
        } else {
          console.warn(
            "Unsupported Ashara Mubashara language preference; using Pashto.",
          );
        }
      } catch (error) {
        console.error(
          "Failed to load Ashara Mubashara language preference:",
          error,
        );
      }
    };

    loadLanguagePreference();
    return () => {
      active = false;
    };
  }, []);

  const handleLanguageSelect = async (value) => {
    if (!SUPPORTED_LANGUAGES.includes(value)) {
      console.error("Unsupported Ashara Mubashara language selected:", value);
      return;
    }

    userSelectedLanguage.current = true;
    setSelectedLanguage(value);

    try {
      await AsyncStorage.setItem(LANGUAGE_PREFERENCE_KEY, value);
    } catch (error) {
      console.error(
        "Failed to save Ashara Mubashara language preference:",
        error,
      );
    }
  };

  return (
    <Animated.View
      entering={motionEntering("fadeUp", 0)}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 16,
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          entering={FadeInDown.duration(320)}
          style={[styles.header, { flexDirection: "row" }]}
        >
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={pageText("Go back")}
            style={[
              styles.headerButton,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.outlineVariant,
              },
            ]}
          >
            <Icon
              source="arrow-left"
              size={20}
              color={theme.colors.onSurface}
            />
          </Pressable>
          <View style={[styles.headerActions, { flexDirection: "row" }]}>
            <View
              style={[styles.sectionPill, { backgroundColor: `${accent}18` }]}
            >
              <Text style={[styles.sectionPillText, { color: accent }]}>
                {pageText("learn")}
              </Text>
            </View>
            <Pressable
              onPress={() => setPickerVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={`${pageText("Select translation language")}: ${selectedLanguageLabel}`}
              style={[
                styles.headerButton,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.outlineVariant,
                },
              ]}
            >
              <Icon
                source="translate"
                size={20}
                color={theme.colors.onSurface}
              />
            </Pressable>
          </View>
        </Animated.View>

        <Animated.View
          entering={FadeInUp.delay(70).duration(420)}
          style={[
            styles.hero,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
              shadowOpacity: theme.dark ? 0.2 : 0.07,
            },
          ]}
        >
          <View style={[styles.heroIcon, { backgroundColor: `${accent}18` }]}>
            <Icon source="account-group-outline" size={27} color={accent} />
          </View>
          <Text
            style={[
              styles.heroTitle,
              { color: theme.colors.onSurface, textAlign, writingDirection },
            ]}
          >
            {pageText("Ten Promised Companions")}
          </Text>
          <Text
            style={[
              styles.heroDescription,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection,
              },
            ]}
          >
            {companionsData.introduction[contentLanguage] ||
              companionsData.introduction.english}
          </Text>
          <View
            style={[
              styles.countPill,
              {
                backgroundColor: theme.colors.background,
                flexDirection,
                alignSelf: rtl ? "flex-end" : "flex-start",
              },
            ]}
          >
            <Icon source="star-four-points-outline" size={15} color={accent} />
            <Text style={[styles.countText, { color: accent }]}>
              {companionsData.ashara_mubashara.length} {pageText("companions")}
            </Text>
          </View>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(140).duration(340)}
          style={[
            styles.listHeading,
            { alignItems: rtl ? "flex-end" : "flex-start" },
          ]}
        >
          <Text
            style={[
              styles.listTitle,
              { color: theme.colors.onSurface, textAlign, writingDirection },
            ]}
          >
            {pageText("Meet the companions")}
          </Text>
          <Text
            style={[
              styles.listHint,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection,
              },
            ]}
          >
            {pageText("Tap a companion to read more")}
          </Text>
        </Animated.View>

        {companionsData.ashara_mubashara.map((companion, index) => {
          const expanded = expandedId === companion.id;
          const name =
            companion.name[contentLanguage] || companion.name.english;
          const title =
            companion.title[contentLanguage] || companion.title.english;
          const fullName =
            companion.full_name[contentLanguage] || companion.full_name.english;
          const info =
            companion.info[contentLanguage] || companion.info.english;

          return (
            <Animated.View
              key={companion.id}
              entering={FadeInDown.delay(170 + index * 36).duration(320)}
              layout={Layout.springify()}
              style={[
                styles.companionCardShadow,
                {
                  shadowOpacity: theme.dark
                    ? expanded
                      ? 0.25
                      : 0.17
                    : expanded
                      ? 0.12
                      : 0.055,
                  elevation: expanded ? 3 : 2,
                },
              ]}
            >
              <View
                style={[
                  styles.companionCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: expanded
                      ? `${accent}66`
                      : theme.colors.outlineVariant,
                  },
                ]}
              >
                <Pressable
                  onPress={() => setExpandedId(expanded ? null : companion.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={`${name}, ${title}`}
                  android_ripple={{
                    color: theme.colors.riple,
                    borderless: false,
                  }}
                  style={({ pressed }) => [
                    styles.cardPressable,
                    {
                      flexDirection,
                      opacity: pressed ? 0.86 : 1,
                      backgroundColor: theme.colors.surface,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.numberBadge,
                      { backgroundColor: `${accent}18` },
                    ]}
                  >
                    <Text style={[styles.numberText, { color: accent }]}>
                      {companion.id}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.cardBody,
                      { alignItems: rtl ? "flex-end" : "flex-start" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.companionName,
                        {
                          color: theme.colors.onSurface,
                          textAlign,
                          writingDirection,
                        },
                      ]}
                    >
                      {name}
                    </Text>
                    <Text
                      style={[
                        styles.companionTitle,
                        { color: accent, textAlign, writingDirection },
                      ]}
                      numberOfLines={2}
                    >
                      {title}
                    </Text>
                    {contentLanguage !== "arabic" && (
                      <Text
                        style={[
                          styles.arabicName,
                          { color: theme.colors.onSurfaceVariant },
                        ]}
                      >
                        {companion.name.arabic}
                      </Text>
                    )}
                  </View>
                  <Icon
                    source={expanded ? "chevron-up" : "chevron-down"}
                    size={23}
                    color={theme.colors.onSurfaceVariant}
                  />
                </Pressable>

                {expanded && (
                  <Animated.View
                    entering={FadeInDown.duration(180)}
                    exiting={FadeOut.duration(130)}
                    style={[
                      styles.details,
                      { borderTopColor: theme.colors.outlineVariant },
                    ]}
                  >
                    <Text
                      style={[
                        styles.detailLabel,
                        {
                          color: theme.colors.onSurfaceVariant,
                          textAlign,
                          writingDirection,
                        },
                      ]}
                    >
                      {pageText("Full name")}
                    </Text>
                    <Text
                      style={[
                        styles.detailText,
                        {
                          color: theme.colors.onSurface,
                          textAlign,
                          writingDirection,
                        },
                      ]}
                    >
                      {fullName}
                    </Text>
                    <Text
                      style={[
                        styles.detailLabel,
                        styles.aboutLabel,
                        {
                          color: theme.colors.onSurfaceVariant,
                          textAlign,
                          writingDirection,
                        },
                      ]}
                    >
                      {pageText("About")}
                    </Text>
                    <Text
                      style={[
                        styles.detailText,
                        {
                          color: theme.colors.onSurface,
                          textAlign,
                          writingDirection,
                        },
                      ]}
                    >
                      {info}
                    </Text>
                    <Text
                      style={[
                        styles.detailLabel,
                        styles.aboutLabel,
                        {
                          color: theme.colors.onSurfaceVariant,
                          textAlign,
                          writingDirection,
                        },
                      ]}
                    >
                      {pageText("Sources")}
                    </Text>
                    {companion.sources.map((source) => (
                      <Text
                        key={source}
                        style={[
                          styles.sourceText,
                          {
                            color: theme.colors.onSurfaceVariant,
                            textAlign,
                            writingDirection,
                          },
                        ]}
                      >
                        {`• ${source}`}
                      </Text>
                    ))}
                  </Animated.View>
                )}
              </View>
            </Animated.View>
          );
        })}

        <Animated.View
          entering={FadeInUp.delay(230).duration(380)}
          style={[
            styles.referenceCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
              shadowOpacity: theme.dark ? 0.2 : 0.065,
            },
          ]}
        >
          <View style={[styles.referenceHeading, { flexDirection }]}>
            <Icon
              source="book-open-page-variant-outline"
              size={19}
              color={accent}
            />
            <Text
              style={[
                styles.referenceLabel,
                { color: theme.colors.onSurface, textAlign, writingDirection },
              ]}
            >
              {pageText("Main hadith reference")}
            </Text>
          </View>
          <Text
            style={[
              styles.referenceCitation,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection,
              },
            ]}
          >
            {companionsData.main_hadith_reference.reference}
          </Text>
          <Text
            style={[
              styles.referenceText,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection,
              },
            ]}
          >
            {companionsData.main_hadith_reference[contentLanguage] ||
              companionsData.main_hadith_reference.english}
          </Text>
          <Text
            style={[
              styles.detailLabel,
              styles.aboutLabel,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection,
              },
            ]}
          >
            {pageText("Grading")}
          </Text>
          <Text
            style={[
              styles.referenceText,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection,
              },
            ]}
          >
            {companionsData.main_hadith_reference.grading[contentLanguage] ||
              companionsData.main_hadith_reference.grading.english}
          </Text>
        </Animated.View>

        <View
          style={[
            styles.referenceCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
              shadowOpacity: theme.dark ? 0.2 : 0.065,
            },
          ]}
        >
          <Text
            style={[
              styles.referenceLabel,
              { color: theme.colors.onSurface, textAlign, writingDirection },
            ]}
          >
            {pageText("Notes")}
          </Text>
          <Text
            style={[
              styles.referenceText,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection,
              },
            ]}
          >
            {companionsData.notes[contentLanguage] ||
              companionsData.notes.english}
          </Text>
        </View>

        <View style={styles.glossary}>
          <Text
            style={[
              styles.listTitle,
              { color: theme.colors.onSurface, textAlign, writingDirection },
            ]}
          >
            {pageText("Glossary")}
          </Text>
          {Object.entries(companionsData.glossary).map(([term, translations]) => (
            <View
              key={term}
              style={[
                styles.glossaryItem,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.outlineVariant,
                },
              ]}
            >
              <Text
                style={[
                  styles.detailLabel,
                  { color: accent, textAlign, writingDirection },
                ]}
              >
                {term.replaceAll("_", " ")}
              </Text>
              <Text
                style={[
                  styles.detailText,
                  {
                    color: theme.colors.onSurfaceVariant,
                    textAlign,
                    writingDirection,
                  },
                ]}
              >
                {translations[contentLanguage] || translations.english}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <FloatingLanguagePickerModal
        visible={pickerVisible}
        title={pageText("Select translation language")}
        options={translationOptions}
        selectedValue={contentLanguage}
        onSelect={handleLanguageSelect}
        onClose={() => setPickerVisible(false)}
      />
    </Animated.View>
  );
};

export default AsharaMubashara;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 36,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  header: {
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerActions: {
    alignItems: "center",
    gap: 8,
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    shadowOpacity: 0.06,
    elevation: 1,
  },
  sectionPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
  },
  sectionPillText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  hero: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    padding: 20,
    marginBottom: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
    elevation: 3,
  },
  heroIcon: {
    height: 48,
    width: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 26,
    lineHeight: 33,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
  },
  countPill: {
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 18,
    marginTop: 16,
  },
  countText: {
    fontSize: 12,
    fontWeight: "700",
  },
  listHeading: {
    marginBottom: 12,
  },
  listTitle: {
    fontSize: 19,
    fontWeight: "800",
  },
  listHint: {
    fontSize: 11,
    marginTop: 4,
  },
  companionCard: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  companionCardShadow: {
    marginBottom: 12,
    borderRadius: 19,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 9,
  },
  cardPressable: {
    minHeight: 82,
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  numberBadge: {
    height: 38,
    width: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: {
    fontSize: 15,
    fontWeight: "800",
  },
  cardBody: {
    flex: 1,
    gap: 3,
  },
  companionName: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "700",
  },
  companionTitle: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  arabicName: {
    alignSelf: "stretch",
    fontSize: 12,
    textAlign: "right",
    writingDirection: "rtl",
    marginTop: 2,
  },
  details: {
    marginHorizontal: 15,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 5,
  },
  detailText: {
    fontSize: 14,
    lineHeight: 22,
  },
  aboutLabel: {
    marginTop: 15,
  },
  sourceText: {
    fontSize: 12,
    lineHeight: 19,
  },
  referenceCard: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    marginTop: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 9,
    elevation: 2,
  },
  referenceHeading: {
    alignItems: "center",
    gap: 8,
    marginBottom: 9,
  },
  referenceLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
  },
  referenceText: {
    fontSize: 13,
    lineHeight: 20,
  },
  referenceCitation: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "700",
    marginTop: 12,
  },
  glossary: {
    gap: 12,
    marginTop: 20,
  },
  glossaryItem: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
});
