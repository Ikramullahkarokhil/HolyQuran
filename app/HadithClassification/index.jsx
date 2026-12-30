import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeOut,
  Layout,
} from "react-native-reanimated";
import { motionEntering } from "../../components/AnimationEngine";
import { Icon, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import classificationData from "../../assets/Hadiths/hadith_classification_full.json";
import FloatingLanguagePickerModal from "../../components/FloatingLanguagePickerModal";
import englishStrings from "../../locales/en.json";
import pashtoStrings from "../../locales/pa.json";
import dariStrings from "../../locales/da.json";
import {
  getFlexDirection,
  getTextAlignment,
  getWritingDirection,
  isRTL,
} from "../../components/utils/rtlUtils";

const LANGUAGE_PREFERENCE_KEY = "hadith_classification_language";
const SUPPORTED_LANGUAGES = ["english", "pashto", "dari", "arabic"];
const UI_STRINGS = {
  english: englishStrings,
  pashto: pashtoStrings,
  dari: dariStrings,
  arabic: {
    "Go back": "رجوع",
    "Hadith classification": "تصنيف الحديث",
    "Explore Hadith grades and what they mean.": "تعرّف على درجات الحديث ومعانيها.",
    "Classification grades": "درجات التصنيف",
    "Tap a grade to explore its details.": "اضغط على درجة لاستكشاف تفاصيلها.",
    Meaning: "المعنى",
    Description: "الوصف",
    Criteria: "المعايير",
    Usage: "الاستخدام",
    "Famous collections": "المصنفات المشهورة",
    "At a glance": "نظرة عامة",
    "Used in rulings": "يُستدل به في الأحكام",
    "Not primary evidence": "ليس دليلاً أساسياً",
    "Important notes": "ملاحظات مهمة",
    "Main sources": "المصادر الرئيسية",
    References: "المراجع",
    "This guide explains Hadith grades; it does not grade individual narrations.":
      "يشرح هذا الدليل درجات الحديث، ولا يصنّف الأحاديث الفردية.",
    "Select translation language": "اختر لغة الترجمة",
    English: "الإنجليزية",
    Pashto: "البشتو",
    Dari: "الدَّرِيَّة",
    Arabic: "العربية",
  },
};

const GRADE_COLORS = ["#258768", "#4778C7", "#C27B22", "#C54747"];

const HadithClassificationScreen = () => {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selectedLanguage, setSelectedLanguage] = useState("pashto");
  const [pickerVisible, setPickerVisible] = useState(false);
  const [expandedGrade, setExpandedGrade] = useState(null);
  const userSelectedLanguage = useRef(false);
  const contentLanguage = selectedLanguage;
  const strings = UI_STRINGS[contentLanguage] || englishStrings;
  const pageText = (key) => strings[key] || englishStrings[key] || key;
  const rtl = isRTL(contentLanguage);
  const textAlign = getTextAlignment(contentLanguage);
  const writingDirection = getWritingDirection(contentLanguage);
  const flexDirection = getFlexDirection(contentLanguage);
  const translationOptions = [
    { label: pageText("English"), value: "english", icon: "translate" },
    { label: pageText("Pashto"), value: "pashto", icon: "translate" },
    { label: pageText("Dari"), value: "dari", icon: "translate" },
    { label: pageText("Arabic"), value: "arabic", icon: "translate" },
  ];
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
            "Unsupported Hadith classification language preference; using Pashto.",
          );
        }
      } catch (error) {
        console.error(
          "Failed to load Hadith classification language preference:",
          error,
        );
      }
    };

    loadLanguagePreference();
    return () => {
      active = false;
    };
  }, []);

  const colors = useMemo(
    () => ({
      accent: theme.colors.progressColor || theme.colors.primary,
      background: theme.colors.background,
      border: theme.colors.outlineVariant || theme.colors.border,
      secondary:
        theme.colors.onSurfaceVariant || theme.colors.textColor || "#777",
      surface: theme.colors.surface,
      text: theme.colors.onSurface || theme.colors.textColor,
    }),
    [theme],
  );

  const localized = (value) =>
    value?.[contentLanguage] ?? value?.english ?? "";
  const grades = classificationData.classifications || [];
  const summaries = classificationData.summary_table || [];
  const notes =
    classificationData.important_notes?.[contentLanguage] ||
    classificationData.important_notes?.english ||
    [];
  const sources =
    classificationData.main_sources?.[contentLanguage] ||
    classificationData.main_sources?.english ||
    [];

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  };

  const handleLanguageSelect = async (value) => {
    if (!SUPPORTED_LANGUAGES.includes(value)) {
      console.error(
        "Unsupported Hadith classification language selected:",
        value,
      );
      return;
    }

    userSelectedLanguage.current = true;
    setSelectedLanguage(value);

    try {
      await AsyncStorage.setItem(LANGUAGE_PREFERENCE_KEY, value);
    } catch (error) {
      console.error(
        "Failed to save Hadith classification language preference:",
        error,
      );
    }
    setPickerVisible(false);
  };

  return (
    <Animated.View
      entering={motionEntering("fadeUp", 0)}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar
        barStyle={theme.dark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 28 },
        ]}
      >
        <Animated.View
          entering={FadeInDown.duration(320)}
          style={[
            styles.header,
            { flexDirection, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel={pageText("Go back")}
            style={({ pressed }) => [
              styles.backButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.76 : 1,
              },
            ]}
          >
            <Icon
              source={rtl ? "arrow-right" : "arrow-left"}
              size={21}
              color={colors.text}
            />
          </Pressable>
          <Text
            style={[
              styles.headerTitle,
              { color: colors.text, textAlign, writingDirection },
            ]}
          >
            {localized(classificationData.title)}
          </Text>
          <Pressable
            onPress={() => setPickerVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={pageText("Select translation language")}
            style={({ pressed }) => [
              styles.languageButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.76 : 1,
              },
            ]}
          >
            <Icon source="translate" size={20} color={colors.accent} />
          </Pressable>
        </Animated.View>

        <Animated.View
          entering={FadeInUp.delay(70).duration(420)}
          style={[
            styles.hero,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.accent,
            },
          ]}
        >
          <View
            style={[
              styles.heroIcon,
              { backgroundColor: `${colors.accent}18` },
            ]}
          >
            <Icon source="book-check-outline" size={25} color={colors.accent} />
          </View>
          <Text
            style={[
              styles.heroDescription,
              { color: colors.secondary, textAlign, writingDirection },
            ]}
          >
            {localized(classificationData.introduction)}
          </Text>
          <View
            style={[
              styles.notice,
              {
                backgroundColor: `${colors.accent}12`,
                flexDirection,
              },
            ]}
          >
            <Icon source="information-outline" size={18} color={colors.accent} />
            <Text
              style={[
                styles.noticeText,
                { color: colors.text, textAlign, writingDirection },
              ]}
            >
              {pageText(
                "This guide explains Hadith grades; it does not grade individual narrations.",
              )}
            </Text>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(140).duration(340)}>
          <SectionHeading
            title={pageText("Classification grades")}
            subtitle={pageText("Tap a grade to explore its details.")}
            colors={colors}
            textAlign={textAlign}
            writingDirection={writingDirection}
          />
        </Animated.View>
        {grades.map((grade, index) => {
          const expanded = expandedGrade === grade.grade;
          const gradeColor = GRADE_COLORS[index % GRADE_COLORS.length];
          const criteria =
            grade.criteria?.[contentLanguage] || grade.criteria?.english || [];
          const collections = grade.famous_collections || [];

          return (
            <Animated.View
              key={grade.grade}
              entering={FadeInDown.delay(170 + index * 36).duration(320)}
              layout={Layout.springify()}
              style={[
                styles.gradeCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: expanded
                    ? `${gradeColor}80`
                    : colors.border,
                  shadowColor: gradeColor,
                },
              ]}
            >
              <Pressable
                onPress={() =>
                  setExpandedGrade(expanded ? null : grade.grade)
                }
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                android_ripple={{
                  color: `${gradeColor}18`,
                  borderless: false,
                }}
                style={({ pressed }) => [
                  styles.gradeHeader,
                  { flexDirection },
                  pressed && { opacity: 0.78 },
                ]}
              >
                <View
                  style={[
                    styles.gradeDot,
                    { backgroundColor: gradeColor },
                  ]}
                />
                <View style={styles.gradeHeadingText}>
                  <Text
                    style={[
                      styles.gradeTitle,
                      { color: colors.text, textAlign, writingDirection },
                    ]}
                  >
                    {localized(grade)}
                  </Text>
                  <Text
                    style={[
                      styles.gradeMeaning,
                      { color: colors.secondary, textAlign, writingDirection },
                    ]}
                  >
                    {localized(grade.meaning)}
                  </Text>
                </View>
                <Icon
                  source={expanded ? "chevron-up" : "chevron-down"}
                  size={22}
                  color={colors.secondary}
                />
              </Pressable>

              {expanded ? (
                <Animated.View
                  entering={FadeInDown.duration(180)}
                  exiting={FadeOut.duration(130)}
                  style={[
                    styles.gradeDetails,
                    {
                      borderTopColor: colors.border,
                      alignItems: rtl ? "flex-end" : "flex-start",
                    },
                  ]}
                >
                  <DetailBlock
                    title={pageText("Description")}
                    text={localized(grade.description)}
                    colors={colors}
                    textAlign={textAlign}
                    writingDirection={writingDirection}
                  />
                  <DetailBlock
                    title={pageText("Usage")}
                    text={localized(grade.usage)}
                    colors={colors}
                    textAlign={textAlign}
                    writingDirection={writingDirection}
                  />
                  {criteria.length > 0 ? (
                    <View style={styles.detailBlock}>
                      <Text
                        style={[
                          styles.detailLabel,
                          { color: colors.text, textAlign, writingDirection },
                        ]}
                      >
                        {pageText("Criteria")}
                      </Text>
                      {criteria.map((criterion, criterionIndex) => (
                        <View
                          key={`${grade.grade}-criterion-${criterionIndex}`}
                          style={[styles.bulletRow, { flexDirection }]}
                        >
                          <View
                            style={[
                              styles.bullet,
                              { backgroundColor: gradeColor },
                            ]}
                          />
                          <Text
                            style={[
                              styles.detailText,
                              {
                                color: colors.secondary,
                                textAlign,
                                writingDirection,
                              },
                            ]}
                          >
                            {criterion}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {collections.length > 0 ? (
                    <View style={styles.detailBlock}>
                      <Text
                        style={[
                          styles.detailLabel,
                          { color: colors.text, textAlign, writingDirection },
                        ]}
                      >
                        {pageText("Famous collections")}
                      </Text>
                      <View style={styles.collectionChips}>
                        {collections.map((collection) => (
                          <View
                            key={collection}
                            style={[
                              styles.collectionChip,
                              {
                                backgroundColor: `${gradeColor}12`,
                                borderColor: `${gradeColor}38`,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.collectionText,
                                { color: colors.text },
                              ]}
                            >
                              {collection}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </Animated.View>
              ) : null}
            </Animated.View>
          );
        })}

        <Animated.View entering={FadeInDown.delay(230).duration(380)}>
          <SectionHeading
            title={pageText("At a glance")}
            colors={colors}
            textAlign={textAlign}
            writingDirection={writingDirection}
          />
        </Animated.View>
        <View style={styles.summaryList}>
          {summaries.map((summary, index) => {
            const grade = grades.find((item) => item.grade === summary.grade);
            const gradeColor = GRADE_COLORS[index % GRADE_COLORS.length];
            return (
              <Animated.View
                key={summary.grade}
                entering={FadeInDown.delay(260 + index * 36).duration(320)}
                layout={Layout.springify()}
                style={[
                  styles.summaryCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderStartColor: gradeColor,
                  },
                ]}
              >
                <View style={[styles.summaryTop, { flexDirection }]}>
                  <Text
                    style={[
                      styles.summaryGrade,
                      { color: colors.text, textAlign, writingDirection },
                    ]}
                  >
                    {grade ? localized(grade) : summary.grade}
                  </Text>
                  <Text
                    style={[
                      styles.reliability,
                      {
                        color: gradeColor,
                        backgroundColor: `${gradeColor}14`,
                      },
                    ]}
                  >
                    {localized(summary.reliability)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.summaryNotes,
                    { color: colors.secondary, textAlign, writingDirection },
                  ]}
                >
                  {localized(summary.notes)}
                </Text>
                <Text
                  style={[
                    styles.evidence,
                    {
                      color: summary.used_for_rulings
                        ? colors.accent
                        : colors.secondary,
                      textAlign,
                      writingDirection,
                    },
                  ]}
                >
                  {summary.used_for_rulings
                    ? pageText("Used in rulings")
                    : pageText("Not primary evidence")}
                </Text>
              </Animated.View>
            );
          })}
        </View>

        <Animated.View entering={FadeInDown.delay(380).duration(340)}>
          <SectionHeading
            title={pageText("Important notes")}
            colors={colors}
            textAlign={textAlign}
            writingDirection={writingDirection}
          />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(410).duration(320)}
          style={[
            styles.infoCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {notes.map((note, index) => (
            <View
              key={`note-${index}`}
              style={[styles.bulletRow, { flexDirection }]}
            >
              <Icon
                source="check-circle-outline"
                size={18}
                color={colors.accent}
              />
              <Text
                style={[
                  styles.detailText,
                  { color: colors.text, textAlign, writingDirection },
                ]}
              >
                {note}
              </Text>
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(460).duration(340)}>
          <SectionHeading
            title={pageText("Main sources")}
            colors={colors}
            textAlign={textAlign}
            writingDirection={writingDirection}
          />
        </Animated.View>
        <View style={styles.sourceList}>
          {sources.map((source, index) => (
            <Animated.View
              key={`source-${index}`}
              entering={FadeInDown.delay(490 + index * 35).duration(320)}
              style={[
                styles.sourceCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  flexDirection,
                },
              ]}
            >
              <Icon source="book-open-variant" size={19} color={colors.accent} />
              <Text
                style={[
                  styles.detailText,
                  {
                    color: colors.text,
                    textAlign,
                    writingDirection,
                    flex: 1,
                  },
                ]}
              >
                {source}
              </Text>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(730).duration(340)}>
          <SectionHeading
            title={pageText("References")}
            colors={colors}
            textAlign={textAlign}
            writingDirection={writingDirection}
          />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.delay(760).duration(320)}
          style={[
            styles.infoCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {(classificationData.references || []).map((reference) => (
            <View
              key={reference.source}
              style={[
                styles.referenceItem,
                { borderBottomColor: colors.border },
              ]}
            >
              <Text style={[styles.detailLabel, { color: colors.text }]}>
                {reference.source}
              </Text>
              <Text style={[styles.detailText, { color: colors.secondary }]}>
                {reference.note}
              </Text>
            </View>
          ))}
        </Animated.View>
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

const SectionHeading = ({
  title,
  subtitle,
  colors,
  textAlign,
  writingDirection,
}) => (
  <View style={styles.sectionHeading}>
    <Text
      style={[
        styles.sectionTitle,
        { color: colors.text, textAlign, writingDirection },
      ]}
    >
      {title}
    </Text>
    {subtitle ? (
      <Text
        style={[
          styles.sectionSubtitle,
          { color: colors.secondary, textAlign, writingDirection },
        ]}
      >
        {subtitle}
      </Text>
    ) : null}
  </View>
);

const DetailBlock = ({ title, text, colors, textAlign, writingDirection }) => (
  <View style={styles.detailBlock}>
    <Text
      style={[
        styles.detailLabel,
        { color: colors.text, textAlign, writingDirection },
      ]}
    >
      {title}
    </Text>
    <Text
      style={[
        styles.detailText,
        { color: colors.secondary, textAlign, writingDirection },
      ]}
    >
      {text}
    </Text>
  </View>
);

export default HadithClassificationScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    paddingHorizontal: 18,
  },
  header: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 18,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
  },
  languageButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  hero: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    marginBottom: 24,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 3,
  },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 22,
  },
  notice: {
    alignItems: "center",
    gap: 9,
    borderRadius: 14,
    padding: 12,
    marginTop: 16,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
  sectionHeading: {
    marginBottom: 12,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
  },
  sectionSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  gradeCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    marginBottom: 11,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 7,
    elevation: 1,
  },
  gradeHeader: {
    minHeight: 76,
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  gradeDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  gradeHeadingText: {
    flex: 1,
  },
  gradeTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
  },
  gradeMeaning: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  gradeDetails: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 15,
  },
  detailBlock: {
    width: "100%",
    gap: 5,
  },
  detailLabel: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
  },
  detailText: {
    fontSize: 13,
    lineHeight: 20,
  },
  bulletRow: {
    width: "100%",
    alignItems: "flex-start",
    gap: 9,
    marginTop: 4,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  collectionChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 3,
  },
  collectionChip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  collectionText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
  },
  summaryList: {
    gap: 9,
    marginBottom: 24,
  },
  summaryCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderStartWidth: 3,
    borderRadius: 15,
    padding: 13,
    gap: 5,
  },
  summaryTop: {
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  summaryGrade: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  reliability: {
    overflow: "hidden",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: "700",
  },
  summaryNotes: {
    fontSize: 12,
    lineHeight: 18,
  },
  evidence: {
    fontSize: 11,
    lineHeight: 17,
    fontWeight: "700",
    marginTop: 2,
  },
  infoCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    padding: 14,
    gap: 12,
    marginBottom: 24,
  },
  sourceList: {
    gap: 8,
    marginBottom: 24,
  },
  sourceCard: {
    minHeight: 48,
    alignItems: "center",
    gap: 11,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  referenceItem: {
    gap: 4,
    paddingBottom: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
