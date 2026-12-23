import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { LegendList } from "@legendapp/list/react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FloatingLanguagePickerModal from "./FloatingLanguagePickerModal";
import GeneralModal from "./GeneralModal";
import {
  useAppLanguageStore,
  useInfoBookLanguageStore,
} from "./store/store";
import {
  getLocalizedInfoReference,
  getLocalizedInfoSectionTitle,
} from "./infoBooks";
import {
  LANGUAGE_KEYS,
  getKitabLocalizedText,
  hasSelectedLanguageContent,
} from "./infoBookLocalization";
import {
  getTextAlignment,
  getWritingDirection,
} from "./utils/rtlUtils";

const KITAB_LABELS = {
  "about this topic": {
    pashto: "د دې موضوع په اړه",
    dari: "دربارهٔ این موضوع",
    arabic: "حول هذا الموضوع",
  },
  "choose translation language": {
    pashto: "د ژباړې ژبه وټاکئ",
    dari: "زبان ترجمه را انتخاب کنید",
    arabic: "اختر لغة الترجمة",
  },
  back: { pashto: "شاته", dari: "بازگشت", arabic: "رجوع" },
  "school comparison": {
    pashto: "د فقهي مذهبونو پرتله",
    dari: "مقایسهٔ مذاهب فقهی",
    arabic: "مقارنة المذاهب",
  },
  "frequently asked questions": {
    pashto: "عامې پوښتنې",
    dari: "پرسش‌های رایج",
    arabic: "الأسئلة الشائعة",
  },
  glossary: { pashto: "اصطلاحات", dari: "واژه‌نامه", arabic: "المصطلحات" },
  "key hadith references": {
    pashto: "مهم حدیثي سرچینې",
    dari: "منابع مهم حدیث",
    arabic: "مراجع الأحاديث",
  },
  "source register": {
    pashto: "د سرچینو نوملړ",
    dari: "فهرست منابع",
    arabic: "سجل المصادر",
  },
  "editorial corrections": {
    pashto: "سمونونه",
    dari: "اصلاحات",
    arabic: "التصحيحات التحريرية",
  },
  notes: { pashto: "یادښتونه", dari: "یادداشت‌ها", arabic: "ملاحظات" },
  "practical checklist": {
    pashto: "عملي لړلیک",
    dari: "فهرست عملی",
    arabic: "قائمة عملية",
  },
  sources: { pashto: "سرچینې", dari: "منابع", arabic: "المصادر" },
  "adhan text": {
    pashto: "د اذان متن",
    dari: "متن اذان",
    arabic: "نص الأذان",
  },
  review: { pashto: "بیاکتنه", dari: "بازبینی", arabic: "المراجعة" },
  "school differences": {
    pashto: "د فقهي مذهبونو اختلافونه",
    dari: "تفاوت مذاهب فقهی",
    arabic: "اختلافات المذاهب",
  },
  edition: { pashto: "چاپ", dari: "نسخه", arabic: "الإصدار" },
  "edition metadata": {
    pashto: "د نسخې معلومات",
    dari: "اطلاعات نسخه",
    arabic: "بيانات الإصدار",
  },
  periodization: {
    pashto: "د دورو وېش",
    dari: "دوره‌بندی",
    arabic: "التقسيم الزمني",
  },
  "thematic lessons": {
    pashto: "موضوعي درسونه",
    dari: "درس‌های موضوعی",
    arabic: "الدروس الموضوعية",
  },
  "key references": {
    pashto: "مهمې سرچینې",
    dari: "منابع مهم",
    arabic: "المراجع الأساسية",
  },
  "major ghazawat": {
    pashto: "لویې غزاوې",
    dari: "غزوات بزرگ",
    arabic: "أبرز الغزوات",
  },
  "major sariyyas": {
    pashto: "مهمې سریې",
    dari: "سریه‌های مهم",
    arabic: "أبرز السرايا",
  },
  "other major events": {
    pashto: "نورې مهمې پېښې",
    dari: "رویدادهای مهم دیگر",
    arabic: "أحداث مهمة أخرى",
  },
  "counting methodology": {
    pashto: "د شمېرلو طریقه",
    dari: "روش شمارش",
    arabic: "منهجية العد",
  },
  "qur'an reference index": {
    pashto: "د قرآني سرچینو لړلیک",
    dari: "نمایهٔ ارجاعات قرآنی",
    arabic: "فهرس المراجع القرآنية",
  },
  "key hadith reference index": {
    pashto: "د حدیثي سرچینو لړلیک",
    dari: "نمایهٔ ارجاعات حدیثی",
    arabic: "فهرس مراجع الأحاديث",
  },
  "contextual milestones": {
    pashto: "اړوندې مهمې پېښې",
    dari: "نقاط عطف مرتبط",
    arabic: "محطات سياقية",
  },
  "reading guide": {
    pashto: "د مطالعې لارښود",
    dari: "راهنمای مطالعه",
    arabic: "دليل القراءة",
  },
  "catalogue scope": {
    pashto: "د نوملړ حدود",
    dari: "دامنهٔ فهرست",
    arabic: "نطاق الفهرس",
  },
  section: { pashto: "برخه", dari: "بخش", arabic: "القسم" },
  details: { pashto: "جزئیات", dari: "جزئیات", arabic: "تفاصيل" },
  "no details available": {
    pashto: "نور معلومات نشته",
    dari: "جزئیاتی موجود نیست",
    arabic: "لا تتوفر تفاصيل",
  },
  english: { pashto: "انګلیسي", dari: "انگلیسی", arabic: "الإنجليزية" },
  arabic: { pashto: "عربي", dari: "عربی", arabic: "العربية" },
  pashto: { pashto: "پښتو", dari: "پشتو", arabic: "البشتو" },
  dari: { pashto: "دري", dari: "دری", arabic: "الدَّرِيَّة" },
  reference: { pashto: "سرچینه", dari: "ارجاع", arabic: "المرجع" },
  topic: { pashto: "موضوع", dari: "موضوع", arabic: "الموضوع" },
  type: { pashto: "ډول", dari: "نوع", arabic: "النوع" },
  use: { pashto: "کارونه", dari: "کاربرد", arabic: "الاستخدام" },
  source: { pashto: "سرچینه", dari: "منبع", arabic: "المصدر" },
  title: { pashto: "سرلیک", dari: "عنوان", arabic: "العنوان" },
  definition: { pashto: "مانا", dari: "تعریف", arabic: "التعريف" },
  summary: { pashto: "لنډیز", dari: "خلاصه", arabic: "الخلاصة" },
  school: { pashto: "فقهي مذهب", dari: "مذهب فقهی", arabic: "المذهب" },
  "event type": { pashto: "د پېښې ډول", dari: "نوع رویداد", arabic: "نوع الحدث" },
  "event kind": { pashto: "د پېښې ډول", dari: "نوع رویداد", arabic: "نوع الحدث" },
  commander: { pashto: "قوماندان", dari: "فرمانده", arabic: "القائد" },
  location: { pashto: "ځای", dari: "مکان", arabic: "الموقع" },
  outcome: { pashto: "پایله", dari: "نتیجه", arabic: "النتيجة" },
  "key figures": { pashto: "مهم شخصیتونه", dari: "چهره‌های مهم", arabic: "الشخصيات البارزة" },
  "classical sources": { pashto: "کلاسیکې سرچینې", dari: "منابع کلاسیک", arabic: "المصادر التراثية" },
  "quran references": { pashto: "قرآني سرچینې", dari: "ارجاعات قرآنی", arabic: "المراجع القرآنية" },
  "hadith references": { pashto: "حدیثي سرچینې", dari: "ارجاعات حدیثی", arabic: "مراجع الأحاديث" },
  "source caution": { pashto: "د سرچینې په اړه یادونه", dari: "یادداشت منبع", arabic: "تنبيه المصدر" },
  "date precision": { pashto: "د نېټې کره‌والی", dari: "دقت تاریخ", arabic: "دقة التاريخ" },
  "prophet personally present": { pashto: "د رسول الله ﷺ ګډون", dari: "حضور پیامبر ﷺ", arabic: "حضور النبي ﷺ" },
  "armed encounter": { pashto: "وسله‌واله نښته", dari: "درگیری مسلحانه", arabic: "اشتباك مسلح" },
  "combat status": { pashto: "د جګړې حالت", dari: "وضعیت نبرد", arabic: "حالة القتال" },
  "quick reference": { pashto: "لنډه لارښود", dari: "راهنمای سریع", arabic: "مرجع سريع" },
  "common nullifiers": { pashto: "عام ماتوونکي", dari: "باطل‌کننده‌های رایج", arabic: "النواقض الشائعة" },
  "disputed examples": { pashto: "اختلافي بېلګې", dari: "نمونه‌های اختلافی", arabic: "أمثلة مختلف فيها" },
  "key warning": { pashto: "مهمه یادونه", dari: "هشدار مهم", arabic: "تنبيه مهم" },
  "source policy": { pashto: "د سرچینو تګلاره", dari: "سیاست منابع", arabic: "سياسة المصادر" },
  "translation status": { pashto: "د ژباړې حالت", dari: "وضعیت ترجمه", arabic: "حالة الترجمة" },
  "not a fatwa": { pashto: "فتوا نه ده", dari: "فتوا نیست", arabic: "ليست فتوى" },
  "review type": { pashto: "د بیاکتنې ډول", dari: "نوع بازبینی", arabic: "نوع المراجعة" },
  "important limit": { pashto: "مهم محدودیت", dari: "محدودیت مهم", arabic: "قيد مهم" },
  "original issue": { pashto: "اصلي ستونزه", dari: "اشکال اصلی", arabic: "الإشكال الأصلي" },
  correction: { pashto: "سمون", dari: "اصلاح", arabic: "التصحيح" },
  scope: { pashto: "حدود", dari: "دامنه", arabic: "النطاق" },
  "source methodology": { pashto: "د سرچینو تګلاره", dari: "روش‌شناسی منابع", arabic: "منهجية المصادر" },
  "sariyya count note": { pashto: "د سریو د شمېر یادونه", dari: "یادداشت شمار سریه‌ها", arabic: "ملاحظة عدد السرايا" },
  "year": { pashto: "کال", dari: "سال", arabic: "السنة" },
  "arabic lines": { pashto: "عربي متن", dari: "متن عربی", arabic: "النص العربي" },
  "fajr addition": { pashto: "د سهار اذان زیاتونه", dari: "عبارت افزودهٔ اذان صبح", arabic: "زيادة أذان الفجر" },
  "reviewed on": { pashto: "د بیاکتنې نېټه", dari: "تاریخ بازبینی", arabic: "تاريخ المراجعة" },
  "prepared date": { pashto: "د چمتو کولو نېټه", dari: "تاریخ تهیه", arabic: "تاريخ الإعداد" },
  "language codes": { pashto: "د ژبو کوډونه", dari: "کدهای زبان", arabic: "رموز اللغات" },
  "content status": { pashto: "د منځپانګې حالت", dari: "وضعیت محتوا", arabic: "حالة المحتوى" },
  "review method": { pashto: "د بیاکتنې طریقه", dari: "روش بازبینی", arabic: "منهج المراجعة" },
  "common practical questions": { pashto: "عامې عملي پوښتنې", dari: "پرسش‌های عملی رایج", arabic: "أسئلة عملية شائعة" },
  question: { pashto: "پوښتنه", dari: "پرسش", arabic: "السؤال" },
  answer: { pashto: "ځواب", dari: "پاسخ", arabic: "الجواب" },
  url: { pashto: "تړونی", dari: "پیوند", arabic: "الرابط" },
  evidence: { pashto: "دلیل", dari: "دلیل", arabic: "الدليل" },
  status: { pashto: "حالت", dari: "وضعیت", arabic: "الحالة" },
  grading: { pashto: "درجه", dari: "درجه", arabic: "الدرجة" },
  note: { pashto: "یادونه", dari: "یادداشت", arabic: "ملاحظة" },
  description: { pashto: "تشریح", dari: "توضیح", arabic: "الوصف" },
  version: { pashto: "نسخه", dari: "نسخه", arabic: "الإصدار" },
  created: { pashto: "جوړ شوی", dari: "ایجاد", arabic: "تاريخ الإنشاء" },
  "language order": { pashto: "د ژبو ترتیب", dari: "ترتیب زبان‌ها", arabic: "ترتيب اللغات" },
  "jurisprudence scope": { pashto: "فقهي حدود", dari: "دامنهٔ فقهی", arabic: "النطاق الفقهي" },
  number: { pashto: "شمېره", dari: "شماره", arabic: "الرقم" },
  before: { pashto: "مخکې", dari: "پیش از آن", arabic: "قبل" },
  steps: { pashto: "ګامونه", dari: "مراحل", arabic: "الخطوات" },
  "full arabic": { pashto: "بشپړ عربي متن", dari: "متن کامل عربی", arabic: "النص العربي الكامل" },
  transliteration: { pashto: "لاتیني لیکدود", dari: "آوانویسی", arabic: "النقل الصوتي" },
  "school note": { pashto: "د مذهب یادونه", dari: "یادداشت مذهب", arabic: "تنبيه المذهب" },
  "meaning pashto": { pashto: "پښتو مانا", dari: "معنای پشتو", arabic: "المعنى بالبشتو" },
  "meaning dari": { pashto: "دري مانا", dari: "معنای دری", arabic: "المعنى بالدريّة" },
  "meaning english": { pashto: "انګلیسي مانا", dari: "معنای انگلیسی", arabic: "المعنى بالإنجليزية" },
};

const getKitabLabel = (label, languageField) => {
  if (languageField === "english") return label;
  const key = label.toLocaleLowerCase().replaceAll("_", " ");
  return (
    KITAB_LABELS[key]?.[languageField] ||
    KITAB_LABELS.details[languageField]
  );
};

export function InfoBookPage({ title, description, children }) {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const language = useAppLanguageStore((state) => state.language);
  const translationLanguage = useInfoBookLanguageStore(
    (state) => state.translationLanguage,
  );
  const initialized = useInfoBookLanguageStore((state) => state.initialized);
  const initializeInfoBookLanguage = useInfoBookLanguageStore(
    (state) => state.initializeInfoBookLanguage,
  );
  const setTranslationLanguage = useInfoBookLanguageStore(
    (state) => state.setTranslationLanguage,
  );
  const [pickerVisible, setPickerVisible] = useState(false);
  const [infoVisible, setInfoVisible] = useState(false);
  const languageField = translationLanguage;
  const textAlign = getTextAlignment(languageField);
  const writingDir = getWritingDirection(languageField);
  const interfaceWritingDir = getWritingDirection(language);
  const localizedTitle = getKitabLocalizedText(title, languageField);
  const localizedDescription = getKitabLocalizedText(
    description,
    languageField,
  );
  useEffect(() => {
    initializeInfoBookLanguage(language);
  }, [initializeInfoBookLanguage, language]);
  const translationOptions = useMemo(
    () => [
      {
        label: getKitabLabel("English", languageField),
        value: "english",
        icon: "translate",
      },
      {
        label: getKitabLabel("Pashto", languageField),
        value: "pashto",
        icon: "translate",
      },
      {
        label: getKitabLabel("Dari", languageField),
        value: "dari",
        icon: "translate",
      },
      {
        label: getKitabLabel("Arabic", languageField),
        value: "arabic",
        icon: "translate",
      },
    ],
    [languageField],
  );
  const pageContext = {
    theme,
    languageField,
    textAlign,
    writingDir,
  };
  const pageContent =
    typeof children === "function" ? children(pageContext) : children;
  const contentItems = flattenPageContent(pageContent);

  if (!initialized) {
    return (
      <View
        style={[
          styles.loading,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 6,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={getKitabLabel("Back", languageField)}
          onPress={() => router.back()}
          style={[
            styles.headerButton,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <MaterialCommunityIcons
            name={interfaceWritingDir === "rtl" ? "arrow-right" : "arrow-left"}
            size={20}
            color={theme.colors.onSurface}
          />
        </Pressable>
        <View
          style={[
            styles.titleCapsule,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.headerTitle,
              {
                color: theme.colors.onSurface,
                writingDirection: writingDir,
              },
            ]}
          >
            {localizedTitle}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={getKitabLabel("About this topic", languageField)}
          onPress={() => setInfoVisible(true)}
          style={[
            styles.headerButton,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="information-outline"
            size={20}
            color={theme.colors.onSurface}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={getKitabLabel(
            "Choose translation language",
            languageField,
          )}
          onPress={() => setPickerVisible(true)}
          style={[
            styles.headerButton,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="translate"
            size={20}
            color={theme.colors.onSurface}
          />
        </Pressable>
      </View>

      <LegendList
        style={styles.list}
        data={contentItems}
        renderItem={({ item }) => item}
        keyExtractor={(item, index) => item.key || `kitab-content-${index}`}
        getItemType={() => "kitab-content"}
        recycleItems={false}
        estimatedItemSize={240}
        drawDistance={480}
        ListHeaderComponent={
          <View style={styles.hero}>
            <Text
              style={[
                styles.heroTitle,
                {
                  color: theme.colors.onSurface,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {localizedTitle}
            </Text>
            {localizedDescription ? (
              <Text
                style={[
                  styles.heroDescription,
                  {
                    color: theme.colors.onSurfaceVariant,
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
              >
                {localizedDescription}
              </Text>
            ) : null}
          </View>
        }
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 64,
            paddingBottom: insets.bottom + 40,
          },
        ]}
        showsVerticalScrollIndicator={false}
      />

      <FloatingLanguagePickerModal
        visible={pickerVisible}
        title={getKitabLabel("Choose translation language", languageField)}
        options={translationOptions}
        selectedValue={languageField}
        onSelect={setTranslationLanguage}
        onClose={() => setPickerVisible(false)}
        writingDirection={interfaceWritingDir}
        textAlign={getTextAlignment(language)}
      />
      <GeneralModal
        visible={infoVisible}
        title={localizedTitle || getKitabLabel("About this topic", languageField)}
        onClose={() => setInfoVisible(false)}
        writingDirection={writingDir}
        textAlign={textAlign}
      >
        <Text
          style={[
            styles.modalDescription,
            {
              color: theme.colors.onSurfaceVariant,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {localizedDescription}
        </Text>
      </GeneralModal>
    </View>
  );
}

function flattenPageContent(children, items = []) {
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      flattenPageContent(child.props.children, items);
    } else {
      items.push(child);
    }
  });
  return items;
}

export function InfoBookSection({
  bookId,
  section,
  index,
  languageField,
  theme,
  textAlign,
  writingDir,
}) {
  const title = section.section_titles
    ? getKitabLocalizedText(section.section_titles, languageField)
    : getLocalizedInfoSectionTitle(bookId, section.section, languageField);
  const sourceTitle =
    section.section_titles?.english || section.section || "";
  const isStepSection =
    /step|how to perform|خطوة بخطوة|گام به گام|گام‌به‌گام/iu.test(
      sourceTitle,
    );
  const visiblePoints = (section.points || []).filter((point) =>
    hasSelectedLanguageContent(point, languageField),
  );

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionNumber, { color: theme.colors.primary }]}>
          {String(index + 1).padStart(2, "0")}
        </Text>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.onSurface,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {title || `${getKitabLabel("Section", languageField)} ${index + 1}`}
        </Text>
      </View>
      {getKitabLocalizedText(section.evidence, languageField) ? (
        <View style={styles.evidenceRow}>
          <MaterialCommunityIcons
            name="format-quote-open"
            size={16}
            color={theme.colors.onSurfaceVariant}
          />
          <Text
            style={[
              styles.evidence,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign: languageField === "arabic" ? "right" : "left",
                writingDirection: languageField === "arabic" ? "rtl" : "ltr",
              },
            ]}
          >
            {getKitabLocalizedText(section.evidence, languageField)}
          </Text>
        </View>
      ) : null}
      {visiblePoints.map((point, pointIndex) => {
        const arabicPoint =
          point && typeof point === "object" ? point.arabic : undefined;
        const translatedPoint = getKitabLocalizedText(point, languageField);
        const additionalFields =
          point && typeof point === "object"
            ? Object.entries(point).filter(([key]) => {
                if (LANGUAGE_KEYS.includes(key)) return false;
                if (key.startsWith("meaning_")) {
                  return key === `meaning_${languageField}`;
                }
                if (key === "full_arabic") return languageField === "arabic";
                return true;
              })
            : [];

        return (
          <View
            key={`${section.section}-${pointIndex}`}
            style={[
              isStepSection ? styles.stepPoint : styles.point,
              isStepSection
                ? {
                    backgroundColor:
                      theme.colors.elevation?.level1 || theme.colors.surface,
                    borderColor: theme.colors.outlineVariant,
                  }
                : pointIndex > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.colors.outlineVariant,
                  },
            ]}
          >
            {isStepSection ? (
              <View
                style={[
                  styles.stepNumber,
                  { backgroundColor: `${theme.colors.primary}18` },
                ]}
              >
                <Text style={[styles.stepNumberText, { color: theme.colors.primary }]}>
                  {String(pointIndex + 1).padStart(2, "0")}
                </Text>
              </View>
            ) : null}
            <View style={styles.pointContent}>
              {arabicPoint && languageField === "arabic" ? (
                <Text
                  style={[
                    styles.arabicPoint,
                    { color: theme.colors.onSurface },
                  ]}
                >
                  {isStepSection ? stripStepPrefix(arabicPoint) : arabicPoint}
                </Text>
              ) : null}
              {translatedPoint && translatedPoint !== arabicPoint ? (
                <Text
                  style={[
                    styles.body,
                    {
                      color: theme.colors.onSurfaceVariant,
                      textAlign,
                      writingDirection: writingDir,
                    },
                  ]}
                >
                  {isStepSection
                    ? stripStepPrefix(translatedPoint)
                    : translatedPoint}
                </Text>
              ) : null}
              {additionalFields.map(([key, value]) => (
                <InfoBookField
                  key={key}
                  label={key}
                  value={value}
                  languageField={languageField}
                  theme={theme}
                  textAlign={key.includes("arabic") ? "right" : textAlign}
                  writingDir={key.includes("arabic") ? "rtl" : writingDir}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function stripStepPrefix(value) {
  return value.replace(/^\s*[0-9٠-٩۰-۹]+\s*[-.)–]\s*/u, "");
}

export function InfoDataSection({
  title,
  value,
  languageField,
  theme,
  textAlign,
  writingDir,
}) {
  const [expanded, setExpanded] = useState(false);
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    !hasSelectedLanguageContent(value, languageField)
  ) {
    return null;
  }
  const collapsible = Array.isArray(value) && value.length >= 8;
  const heading = (
    <Text
      style={[
        styles.dataHeading,
        {
          color: theme.colors.onSurface,
          textAlign,
          writingDirection: writingDir,
          flex: 1,
        },
      ]}
    >
      {getKitabLabel(title, languageField)}
    </Text>
  );

  return (
    <View
      style={[
        styles.dataSection,
        collapsible && [
          styles.collapsibleSection,
          { borderColor: theme.colors.outlineVariant },
        ],
      ]}
    >
      {collapsible ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${getKitabLabel(title, languageField)} (${value.length})`}
          onPress={() => setExpanded((current) => !current)}
          style={({ pressed }) => [
            styles.collapsibleHeading,
            { opacity: pressed ? 0.75 : 1 },
          ]}
        >
          {heading}
          <Text style={[styles.itemCount, { color: theme.colors.primary }]}>
            {value.length}
          </Text>
          <MaterialCommunityIcons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={22}
            color={theme.colors.onSurfaceVariant}
          />
        </Pressable>
      ) : (
        heading
      )}
      {!collapsible || expanded ? (
        <InfoStructuredData
          value={value}
          languageField={languageField}
          theme={theme}
          textAlign={textAlign}
          writingDir={writingDir}
        />
      ) : null}
    </View>
  );
}

export function InfoBookField({
  label,
  value,
  languageField,
  theme,
  textAlign,
  writingDir,
}) {
  const explicitLanguage =
    label.match(/_(english|pashto|dari|arabic)$/)?.[1] ||
    (label === "arabic_lines" ? "arabic" : null);
  if (explicitLanguage && explicitLanguage !== languageField) return null;
  if (
    !explicitLanguage &&
    !hasSelectedLanguageContent(value, languageField)
  ) {
    return null;
  }

  return (
    <View style={styles.dataField}>
      <Text style={[styles.fieldLabel, { color: theme.colors.primary }]}>
        {getKitabLabel(
          formatFieldLabel(
            explicitLanguage
              ? label.replace(/_(english|pashto|dari|arabic)$/, "")
              : label,
          ),
          languageField,
        )}
      </Text>
      {explicitLanguage && typeof value === "string" ? (
        <Text
          style={[
            styles.body,
            {
              color: theme.colors.onSurfaceVariant,
              textAlign: explicitLanguage === "arabic" ? "right" : textAlign,
              writingDirection: explicitLanguage === "arabic" ? "rtl" : writingDir,
            },
          ]}
        >
          {value}
        </Text>
      ) : (
        label === "steps" ? (
          <InfoStepList
            value={value}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        ) : (
          <InfoStructuredData
            value={value}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        )
      )}
    </View>
  );
}

function InfoStepList({
  value,
  languageField,
  theme,
  textAlign,
  writingDir,
}) {
  if (!Array.isArray(value)) {
    return (
      <InfoStructuredData
        value={value}
        languageField={languageField}
        theme={theme}
        textAlign={textAlign}
        writingDir={writingDir}
      />
    );
  }

  const steps = value
    .map((item, index) => ({
      number:
        item && typeof item === "object" && Number.isFinite(item.number)
          ? item.number
          : index + 1,
      text: getKitabLocalizedText(item, languageField),
    }))
    .filter((step) => Boolean(step.text));

  return (
    <View style={styles.stepList}>
      {steps.map((step) => (
        <View
          key={step.number}
          style={[
            styles.stepListItem,
            {
              backgroundColor:
                theme.colors.elevation?.level1 || theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <View
            style={[
              styles.stepNumber,
              { backgroundColor: `${theme.colors.primary}18` },
            ]}
          >
            <Text style={[styles.stepNumberText, { color: theme.colors.primary }]}>
              {String(step.number).padStart(2, "0")}
            </Text>
          </View>
          <Text
            style={[
              styles.body,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection: writingDir,
                flex: 1,
              },
            ]}
          >
            {step.text}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function InfoStructuredData({
  value,
  languageField,
  theme,
  textAlign,
  writingDir,
  selectedLanguageValue = false,
}) {
  if (value === undefined || value === null || value === "") return null;

  if (typeof value === "boolean") {
    const localizedValues = {
      yes: { pashto: "هو", dari: "بله", arabic: "نعم" },
      no: { pashto: "نه", dari: "خیر", arabic: "لا" },
    };
    return (
      <Text style={[styles.body, { color: theme.colors.onSurfaceVariant }]}>
        {languageField === "english"
          ? value
            ? "Yes"
            : "No"
          : localizedValues[value ? "yes" : "no"][languageField]}
      </Text>
    );
  }

  if (typeof value === "string" || typeof value === "number") {
    const localizedValue =
      typeof value === "number"
        ? String(value)
        : selectedLanguageValue
          ? value
          : getKitabLocalizedText(value, languageField);
    if (!localizedValue) return null;
    return (
      <Text
        style={[
          styles.body,
          {
            color: theme.colors.onSurfaceVariant,
            textAlign,
            writingDirection: writingDir,
          },
        ]}
      >
        {localizedValue}
      </Text>
    );
  }

  if (Array.isArray(value)) {
    const simpleSelectedSteps =
      selectedLanguageValue &&
      value.length > 0 &&
      value.every((item) => typeof item === "string");
    if (simpleSelectedSteps) {
      return (
        <InfoStepList
          value={value}
          languageField={languageField}
          theme={theme}
          textAlign={textAlign}
          writingDir={writingDir}
        />
      );
    }

    const numberedSteps =
      value.length > 0 &&
      value.every(
        (item) =>
          item &&
          typeof item === "object" &&
          Number.isFinite(item.number) &&
          LANGUAGE_KEYS.some((key) => key in item),
      );
    if (numberedSteps) {
      return (
        <InfoStepList
          value={value}
          languageField={languageField}
          theme={theme}
          textAlign={textAlign}
          writingDir={writingDir}
        />
      );
    }

    return (
      <View style={styles.dataList}>
        {value
          .filter((item) =>
            selectedLanguageValue
              ? Boolean(item)
              : hasSelectedLanguageContent(item, languageField),
          )
          .map((item, index) => (
            <View
              key={item?.id || item?.reference || index}
              style={[
                styles.dataItem,
                {
                  backgroundColor:
                    theme.colors.elevation?.level1 || theme.colors.surface,
                  borderColor: theme.colors.outlineVariant,
                },
              ]}
            >
              <InfoStructuredData
                value={item}
                languageField={languageField}
                theme={theme}
                textAlign={textAlign}
                writingDir={writingDir}
                selectedLanguageValue={selectedLanguageValue}
              />
            </View>
          ))}
      </View>
    );
  }

  const entries = Object.entries(value);
  const localizedValue = getKitabLocalizedText(value, languageField);
  const hasLanguageFields = LANGUAGE_KEYS.some((key) => key in value);
  const hasOtherFields = entries.some(
    ([key]) => !LANGUAGE_KEYS.includes(key) && key !== "id",
  );
  if (hasLanguageFields && !hasOtherFields) {
    return (
      <InfoStructuredData
        value={localizedValue}
        languageField={languageField}
        theme={theme}
        textAlign={textAlign}
        writingDir={writingDir}
        selectedLanguageValue
      />
    );
  }

  const titleKey = ["name", "title", "term", "school", "question"].find(
    (key) => value[key] !== undefined,
  );
  const localizedTitle = titleKey
    ? getKitabLocalizedText(value[titleKey], languageField)
    : "";
  return (
    <View style={styles.dataObject}>
      {localizedValue || localizedTitle ? (
        <Text
          style={[
            styles.dataTitle,
            {
              color: theme.colors.onSurface,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {localizedValue || localizedTitle}
        </Text>
      ) : null}
      {entries
        .filter(
          ([key]) =>
            key !== "id" &&
            key !== titleKey &&
            !LANGUAGE_KEYS.includes(key),
        )
        .map(([key, item]) => (
          <InfoBookField
            key={key}
            label={key}
            value={item}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        ))}
    </View>
  );
}

export function InfoReferenceSection(props) {
  const { title, value, languageField, theme, textAlign, writingDir } = props;
  if (!value || languageField !== "english") return null;
  const references = (item) => getLocalizedInfoReference(item, languageField);

  return (
    <View style={styles.dataSection}>
      <View style={styles.referenceHeading}>
        <MaterialCommunityIcons
          name="book-open-outline"
          size={17}
          color={theme.colors.primary}
        />
        <Text style={[styles.dataHeading, { color: theme.colors.primary }]}>
          {title}
        </Text>
      </View>
      <Text
        style={[
          styles.body,
          {
            color: theme.colors.onSurfaceVariant,
            textAlign,
            writingDirection: writingDir,
          },
        ]}
      >
        {Array.isArray(value)
          ? value.map(references).join("\n")
          : references(value)}
      </Text>
    </View>
  );
}

export function formatFieldLabel(key) {
  return key
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export { getKitabLabel };

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  container: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 14,
    flexDirection: "row",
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
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 2 },
    }),
  },
  titleCapsule: {
    flex: 1,
    minHeight: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 2 },
    }),
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 20,
  },
  hero: {
    paddingTop: 20,
    paddingBottom: 26,
    gap: 10,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "700",
    lineHeight: 34,
    letterSpacing: -0.3,
  },
  heroDescription: {
    fontSize: 15,
    lineHeight: 24,
  },
  section: {
    marginBottom: 32,
    gap: 14,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  sectionNumber: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginTop: 3,
    minWidth: 28,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 26,
  },
  evidenceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  evidence: {
    flex: 1,
    fontSize: 14,
    lineHeight: 23,
    fontStyle: "italic",
  },
  point: {
    gap: 8,
    paddingTop: 14,
    paddingBottom: 2,
  },
  pointContent: {
    flex: 1,
    gap: 8,
  },
  stepPoint: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    marginBottom: 10,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepNumber: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: "800",
  },
  stepList: {
    gap: 9,
  },
  stepListItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 13,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  arabicPoint: {
    fontSize: 17,
    lineHeight: 30,
    textAlign: "right",
    writingDirection: "rtl",
  },
  body: {
    fontSize: 15,
    lineHeight: 24,
  },
  dataSection: {
    marginBottom: 22,
    gap: 10,
  },
  dataHeading: {
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 26,
  },
  collapsibleSection: {
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  collapsibleHeading: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemCount: {
    minWidth: 28,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
  },
  dataList: {
    gap: 10,
  },
  dataItem: {
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dataObject: {
    gap: 9,
  },
  dataTitle: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 22,
  },
  dataField: {
    gap: 3,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.35,
    textTransform: "uppercase",
  },
  referenceHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  modalDescription: {
    paddingTop: 12,
    paddingBottom: 4,
    fontSize: 15,
    lineHeight: 25,
  },
});
