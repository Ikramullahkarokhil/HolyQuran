import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import seerat from "../../assets/Info/seerat_un_nabi.json";
import Animated from "react-native-reanimated";
import { motionEntering } from "../../components/AnimationEngine";
import FloatingLanguagePickerModal from "../../components/FloatingLanguagePickerModal";
import {
  useAppLanguageStore,
  useInfoBookLanguageStore,
} from "../../components/store/store";
import {
  INFO_BOOK_LANGUAGES,
  LANGUAGE_KEYS,
  getKitabLocalizedText,
  hasSelectedLanguageContent,
} from "../../components/infoBookLocalization";
import {
  getTextAlignment,
  getWritingDirection,
} from "../../components/utils/rtlUtils";

const PAGE_TEXT = {
  english: {
    title: "Seerat-un-Nabi",
    back: "Back",
    chooseLanguage: "Choose language",
    search: "Search the Seerah",
    searchLabel: "Search chapters",
    clearSearch: "Clear search",
    noResults: "No matching chapters",
    sections: "Chapters",
    entries: "entries",
    readMore: "Read full overview",
    readLess: "Show less",
    overview: "A source-aware guide to the Prophet's ﷺ life",
    chapters: "Life chapters",
    additional: "More to explore",
    chronology: "Timeline",
    family: "Family and household",
    people: "Key people",
    quran: "Qur'anic references",
    hadith: "Hadith references",
    sources: "Historical sources",
    glossary: "Glossary",
    method: "Scope and method",
    notes: "Notes",
    confidence: "Evidence",
    high: "Strong evidence",
    well_attested: "Well attested",
    disputed: "Disputed details",
    traditional_report: "Historical report",
    date: "Approximate date",
    details: "Details",
    section: "Section",
    sourceNote: "Source note",
    expand: "Expand section",
    collapse: "Collapse section",
    language: "Language",
  },
  pashto: {
    title: "د رسول الله ﷺ سیرت",
    back: "شاته",
    chooseLanguage: "د ژباړې ژبه وټاکئ",
    search: "په سیرت کې لټون",
    searchLabel: "څپرکي ولټوئ",
    clearSearch: "لټون پاک کړئ",
    noResults: "برابر څپرکی ونه موندل شو",
    sections: "څپرکي",
    entries: "برخې",
    readMore: "بشپړ پېژندنه ولولئ",
    readLess: "لنډ یې کړئ",
    overview: "د رسول الله ﷺ د ژوند مستند لارښود",
    chapters: "د ژوند څپرکي",
    additional: "نور معلومات",
    chronology: "مهالوېش",
    family: "کورنۍ او اهل بیت",
    people: "مهم شخصیتونه",
    quran: "قرآني سرچینې",
    hadith: "حدیثي سرچینې",
    sources: "تاریخي سرچینې",
    glossary: "اصطلاحات",
    method: "حدود او طریقه",
    notes: "یادښتونه",
    confidence: "د روایت کچه",
    high: "پیاوړی دلیل",
    well_attested: "ښه ثابت",
    disputed: "اختلافي جزئیات",
    traditional_report: "تاریخي روایت",
    date: "نږدې نېټه",
    details: "نور معلومات",
    section: "برخه",
    sourceNote: "د سرچینې یادونه",
    expand: "برخه پرانیزئ",
    collapse: "برخه بنده کړئ",
    language: "ژبه",
  },
  dari: {
    title: "سیرهٔ پیامبر ﷺ",
    back: "بازگشت",
    chooseLanguage: "زبان ترجمه را انتخاب کنید",
    search: "جستجو در سیره",
    searchLabel: "جستجوی فصل‌ها",
    clearSearch: "پاک‌کردن جستجو",
    noResults: "فصلی پیدا نشد",
    sections: "فصل‌ها",
    entries: "بخش",
    readMore: "خواندن معرفی کامل",
    readLess: "نمایش کمتر",
    overview: "راهنمای مستند زندگی پیامبر ﷺ",
    chapters: "فصل‌های زندگی",
    additional: "بخش‌های تکمیلی",
    chronology: "گاه‌شمار",
    family: "خانواده و اهل‌بیت",
    people: "شخصیت‌های مهم",
    quran: "ارجاعات قرآنی",
    hadith: "ارجاعات حدیثی",
    sources: "منابع تاریخی",
    glossary: "واژه‌نامه",
    method: "دامنه و روش",
    notes: "یادداشت‌ها",
    confidence: "اعتبار گزارش",
    high: "دلیل نیرومند",
    well_attested: "دارای پشتوانه",
    disputed: "جزئیات مورد اختلاف",
    traditional_report: "گزارش تاریخی",
    date: "تاریخ تقریبی",
    details: "جزئیات",
    section: "بخش",
    sourceNote: "یادداشت منبع",
    expand: "بازکردن بخش",
    collapse: "بستن بخش",
    language: "زبان",
  },
  arabic: {
    title: "السيرة النبوية",
    back: "رجوع",
    chooseLanguage: "اختر لغة الترجمة",
    search: "ابحث في السيرة",
    searchLabel: "البحث في الفصول",
    clearSearch: "مسح البحث",
    noResults: "لا توجد فصول مطابقة",
    sections: "الفصول",
    entries: "عناصر",
    readMore: "عرض النبذة كاملة",
    readLess: "عرض أقل",
    overview: "دليل موثق لحياة النبي ﷺ",
    chapters: "مراحل الحياة",
    additional: "للاطلاع",
    chronology: "الخط الزمني",
    family: "الأسرة وأهل البيت",
    people: "شخصيات بارزة",
    quran: "مراجع قرآنية",
    hadith: "مراجع الحديث",
    sources: "المصادر التاريخية",
    glossary: "المصطلحات",
    method: "النطاق والمنهج",
    notes: "ملاحظات",
    confidence: "درجة الثبوت",
    high: "دليل قوي",
    well_attested: "ثابت في الجملة",
    disputed: "تفاصيل مختلف فيها",
    traditional_report: "خبر تاريخي",
    date: "تاريخ تقريبي",
    details: "تفاصيل",
    section: "القسم",
    sourceNote: "تنبيه المصدر",
    expand: "فتح القسم",
    collapse: "إغلاق القسم",
    language: "اللغة",
  },
};

const CHAPTER_TITLES = [
  {
    pashto: "نسب، قبيله او تاریخي چاپېریال",
    dari: "نسب، قبیله و فضای تاریخی",
  },
  { pashto: "زېږون او ماشومتوب", dari: "تولد و کودکی" },
  {
    pashto: "ځواني، کار او له بعثت مخکې اخلاق",
    dari: "جوانی، کار و اخلاق پیش از بعثت",
  },
  {
    pashto: "له بعثت مخکې واده او کورنۍ",
    dari: "ازدواج و خانواده پیش از بعثت",
  },
  { pashto: "د وحی پیل او بعثت", dari: "آغاز وحی و بعثت" },
  {
    pashto: "پټ دعوت او لومړني مؤمنان",
    dari: "دعوت پنهانی و نخستین مؤمنان",
  },
  { pashto: "ښکاره دعوت او ځورونه", dari: "دعوت آشکار و آزارها" },
  {
    pashto: "حبشې ته هجرت، محاصره او د غم کال",
    dari: "هجرت به حبشه، محاصره و سال اندوه",
  },
  { pashto: "طائف، اسراء او معراج", dari: "طائف، اسراء و معراج" },
  {
    pashto: "د عقبې بیعتونه او مدینې ته هجرت",
    dari: "بیعت‌های عقبه و هجرت به مدینه",
  },
  {
    pashto: "په مدینه کې د ټولنې جوړول",
    dari: "ساخت جامعه در مدینه",
  },
  {
    pashto: "له مدینې مېشتو ډلو سره اړیکې او تړونونه",
    dari: "روابط و پیمان‌ها با گروه‌های مدینه",
  },
  { pashto: "بدر او احد", dari: "بدر و احد" },
  {
    pashto: "خندق او بني قریظه",
    dari: "خندق و بنی‌قریظه",
  },
  { pashto: "حدیبیه او خیبر", dari: "حدیبیه و خیبر" },
  {
    pashto: "لیکونه، پلاوي او د مؤتې غزا",
    dari: "نامه‌ها، هیئت‌ها و غزوهٔ مؤته",
  },
  {
    pashto: "د مکې فتحه، حنین او طائف",
    dari: "فتح مکه، حنین و طائف",
  },
  {
    pashto: "تبوک او د پلاوو کال",
    dari: "تبوک و سال هیئت‌ها",
  },
  { pashto: "حجة الوداع", dari: "حجةالوداع" },
  { pashto: "وروستۍ ناروغي او وفات", dari: "بیماری پایانی و رحلت" },
  {
    pashto: "اخلاق، عبادت او مشري",
    dari: "اخلاق، عبادت و رهبری",
  },
  {
    pashto: "د اسلام پیغام او د نبوت خاتمیت",
    dari: "پیام اسلام و خاتمیت نبوت",
  },
  {
    pashto: "د نبوت نښې او معجزې",
    dari: "نشانه‌های نبوت و معجزات",
  },
];

const FIELD_LABELS = {
  period: {
    english: "Period",
    pashto: "پړاو",
    dari: "دوره",
    arabic: "الفترة",
  },
  approximate_date: {
    english: "Approximate date",
    pashto: "نږدې نېټه",
    dari: "تاریخ تقریبی",
    arabic: "التاريخ التقريبي",
  },
  event: {
    english: "Event",
    pashto: "پېښه",
    dari: "رویداد",
    arabic: "الحدث",
  },
  confidence: {
    english: "Evidence",
    pashto: "د روایت کچه",
    dari: "اعتبار گزارش",
    arabic: "درجة الثبوت",
  },
  source: {
    english: "Source",
    pashto: "سرچینه",
    dari: "منبع",
    arabic: "المصدر",
  },
  wives: {
    english: "Wives",
    pashto: "مېرمنې",
    dari: "همسران",
    arabic: "الزوجات",
  },
  children: {
    english: "Children",
    pashto: "اولادونه",
    dari: "فرزندان",
    arabic: "الأبناء",
  },
  summary: {
    english: "Summary",
    pashto: "لنډیز",
    dari: "خلاصه",
    arabic: "الخلاصة",
  },
  commonly_listed_wives: {
    english: "Commonly listed wives",
    pashto: "مشهورې مېرمنې",
    dari: "همسران مشهور",
    arabic: "الزوجات المذكورات",
  },
  classification_note_i18n: {
    english: "Classification note",
    pashto: "د طبقه‌بندۍ یادونه",
    dari: "یادداشت دسته‌بندی",
    arabic: "تنبيه التصنيف",
  },
  list: {
    english: "List",
    pashto: "لړلیک",
    dari: "فهرست",
    arabic: "القائمة",
  },
  note_i18n: {
    english: "Note",
    pashto: "یادونه",
    dari: "یادداشت",
    arabic: "ملاحظة",
  },
  household_note: {
    english: "Household note",
    pashto: "د کورنۍ یادونه",
    dari: "یادداشت خانواده",
    arabic: "تنبيه حول الأسرة",
  },
  role_i18n: {
    english: "Role",
    pashto: "رول",
    dari: "نقش",
    arabic: "الدور",
  },
  evidence: {
    english: "Evidence",
    pashto: "دلیل",
    dari: "دلیل",
    arabic: "الدليل",
  },
  name_arabic: {
    english: "Name",
    pashto: "نوم",
    dari: "نام",
    arabic: "الاسم",
  },
  name_english: {
    english: "Name",
    pashto: "نوم",
    dari: "نام",
    arabic: "الاسم",
  },
  reference: {
    english: "Reference",
    pashto: "حواله",
    dari: "ارجاع",
    arabic: "المرجع",
  },
  theme: {
    english: "Theme",
    pashto: "موضوع",
    dari: "موضوع",
    arabic: "الموضوع",
  },
  collection: {
    english: "Collection",
    pashto: "ټولګه",
    dari: "مجموعه",
    arabic: "المجموعة",
  },
  topic: {
    english: "Topic",
    pashto: "موضوع",
    dari: "موضوع",
    arabic: "الموضوع",
  },
  use: {
    english: "Use",
    pashto: "کارونه",
    dari: "کاربرد",
    arabic: "الاستخدام",
  },
  caution: {
    english: "Caution",
    pashto: "احتیاط",
    dari: "احتیاط",
    arabic: "تنبيه",
  },
  definition: {
    english: "Definition",
    pashto: "مانا",
    dari: "تعریف",
    arabic: "التعريف",
  },
  purpose: {
    english: "Purpose",
    pashto: "موخه",
    dari: "هدف",
    arabic: "الغرض",
  },
  source_hierarchy: {
    english: "Source hierarchy",
    pashto: "د سرچینو ترتیب",
    dari: "ترتیب منابع",
    arabic: "ترتيب المصادر",
  },
  confidence_labels: {
    english: "Evidence labels",
    pashto: "د روایت کچې",
    dari: "برچسب‌های اعتبار",
    arabic: "درجات الثبوت",
  },
  chronology_caution: {
    english: "Chronology note",
    pashto: "د نېټو یادونه",
    dari: "یادداشت گاه‌شمار",
    arabic: "تنبيه زمني",
  },
  campaign_terminology: {
    english: "Campaign terminology",
    pashto: "د غزا اصطلاحات",
    dari: "اصطلاحات غزوه",
    arabic: "مصطلحات الغزوات",
  },
  english: {
    english: "English",
    pashto: "انګلیسي",
    dari: "انگلیسی",
    arabic: "الإنجليزية",
  },
  pashto: {
    english: "Pashto",
    pashto: "پښتو",
    dari: "پشتو",
    arabic: "البشتو",
  },
  dari: {
    english: "Dari",
    pashto: "دري",
    dari: "دری",
    arabic: "الدارية",
  },
  arabic: {
    english: "Arabic",
    pashto: "عربي",
    dari: "عربی",
    arabic: "العربية",
  },
};

const LANGUAGE_NAMES = {
  english: {
    english: "English",
    pashto: "Pashto",
    dari: "Dari",
    arabic: "Arabic",
  },
  pashto: {
    english: "انګلیسي",
    pashto: "پښتو",
    dari: "دري",
    arabic: "عربي",
  },
  dari: {
    english: "انگلیسی",
    pashto: "پشتو",
    dari: "دری",
    arabic: "عربی",
  },
  arabic: {
    english: "الإنجليزية",
    pashto: "البشتو",
    dari: "الدارية",
    arabic: "العربية",
  },
};

const CONFIDENCE_KEYS = [
  "high",
  "well_attested",
  "disputed",
  "traditional_report",
];
const PERIOD_LABELS = {
  "Before Prophethood": {
    pashto: "له بعثت مخکې",
    dari: "پیش از بعثت",
    arabic: "قبل البعثة",
  },
  "Makkan period": {
    pashto: "مکي پړاو",
    dari: "دورهٔ مکی",
    arabic: "العهد المكي",
  },
  "Before Hijrah": {
    pashto: "له هجرت مخکې",
    dari: "پیش از هجرت",
    arabic: "قبل الهجرة",
  },
  Hijrah: { pashto: "هجرت", dari: "هجرت", arabic: "الهجرة" },
  "Madinan period": {
    pashto: "مدني پړاو",
    dari: "دورهٔ مدنی",
    arabic: "العهد المدني",
  },
  Passing: { pashto: "وفات", dari: "رحلت", arabic: "الوفاة" },
};

const SUPPLEMENTAL_SECTIONS = [
  { id: "chronology", label: "chronology", kind: "timeline" },
  { id: "family_and_household", label: "family", kind: "data" },
  { id: "key_people", label: "people", kind: "data" },
  { id: "key_quranic_references", label: "quran", kind: "data" },
  { id: "key_hadith_references", label: "hadith", kind: "data" },
  {
    id: "historical_sources_and_cautions",
    label: "sources",
    kind: "data",
  },
  { id: "glossary", label: "glossary", kind: "data" },
  { id: "scope_and_method", label: "method", kind: "data" },
  { id: "notes", label: "notes", kind: "data" },
];

const getSectionTitle = (section, index, languageField) => {
  const source = section.section || "";
  const englishTitle = source.match(/\(([^()]*)\)\s*$/)?.[1]?.trim();
  const arabicTitle = source.replace(/\s*\([^()]*\)\s*$/, "").trim();

  if (languageField === "english") return englishTitle || source;
  if (languageField === "arabic") return arabicTitle || "";
  return CHAPTER_TITLES[index]?.[languageField] || "";
};

const getLocalizedPeriod = (value, languageField) => {
  if (typeof value !== "string") return "";
  const [arabic, english] = value.split(/\s\/\s/, 2);
  if (languageField === "english") return english || value;
  if (languageField === "arabic") return arabic || "";
  return PERIOD_LABELS[english]?.[languageField] || "";
};

const getConfidenceLabel = (value, languageField) =>
  CONFIDENCE_KEYS.includes(value) ? PAGE_TEXT[languageField][value] : "";

const getFieldLabel = (field, languageField) =>
  FIELD_LABELS[field]?.[languageField] ||
  PAGE_TEXT[languageField].details;

const getFieldText = (value, field, languageField) => {
  if (field === "period") return getLocalizedPeriod(value, languageField);
  if (field === "confidence") return getConfidenceLabel(value, languageField);
  if (typeof value === "number") return String(value);
  if (
    typeof value === "string" &&
    (field === "name" || field === "name_arabic")
  ) {
    return value;
  }
  return getKitabLocalizedText(value, languageField);
};

function SeeratDisclosure({
  title,
  subtitle,
  badge,
  expanded,
  onPress,
  accessibilityLabel,
  theme,
  textAlign,
  writingDir,
  children,
}) {
  return (
    <View
      style={[
        styles.disclosure,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || title}
        accessibilityState={{ expanded }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.disclosureHeader,
          { opacity: pressed ? 0.78 : 1 },
        ]}
      >
        <View
          style={[
            styles.disclosureIcon,
            { backgroundColor: theme.colors.primaryContainer },
          ]}
        >
          <MaterialCommunityIcons
            name={expanded ? "book-open-page-variant" : "book-outline"}
            size={20}
            color={theme.colors.onPrimaryContainer || theme.colors.primary}
          />
        </View>
        <View style={styles.disclosureText}>
          <Text
            style={[
              styles.disclosureTitle,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={2}
              style={[
                styles.disclosureSubtitle,
                {
                  color: theme.colors.onSurfaceVariant,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {badge ? (
          <View
            style={[
              styles.countBadge,
              { backgroundColor: theme.colors.secondaryContainer },
            ]}
          >
            <Text
              style={[
                styles.countText,
                { color: theme.colors.onSecondaryContainer },
              ]}
            >
              {badge}
            </Text>
          </View>
        ) : null}
        <MaterialCommunityIcons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={22}
          color={theme.colors.onSurfaceVariant}
        />
      </Pressable>
      {expanded ? (
        <View
          style={[
            styles.disclosureContent,
            { borderTopColor: theme.colors.outlineVariant },
          ]}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}

function ConfidenceBadge({ value, languageField, theme }) {
  const label = getConfidenceLabel(value, languageField);
  if (!label) return null;
  return (
    <View
      style={[
        styles.confidenceBadge,
        { backgroundColor: theme.colors.secondaryContainer },
      ]}
    >
      <MaterialCommunityIcons
        name="shield-check-outline"
        size={14}
        color={theme.colors.onSecondaryContainer}
      />
      <Text
        style={[
          styles.confidenceText,
          { color: theme.colors.onSecondaryContainer },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

function ChapterContent({ section, languageField, theme, textAlign, writingDir }) {
  const intro = getKitabLocalizedText(section.intro, languageField);
  const evidence = getKitabLocalizedText(section.evidence, languageField);
  const points = (section.points || []).filter((point) =>
    hasSelectedLanguageContent(point, languageField),
  );

  return (
    <View style={styles.chapterContent}>
      {intro ? (
        <Text
          style={[
            styles.introText,
            {
              color: theme.colors.onSurfaceVariant,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {intro}
        </Text>
      ) : null}
      {evidence ? (
        <View
          style={[
            styles.sourceCallout,
            { backgroundColor: theme.colors.surfaceVariant },
          ]}
        >
          <MaterialCommunityIcons
            name="format-quote-open"
            size={17}
            color={theme.colors.primary}
          />
          <Text
            style={[
              styles.sourceCalloutText,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {evidence}
          </Text>
        </View>
      ) : null}
      {points.map((point, index) => {
        const text = getKitabLocalizedText(point, languageField);
        const arabicText =
          languageField === "arabic" && typeof point.arabic === "string"
            ? point.arabic
            : "";
        const confidence = point.confidence;
        const pointEvidence = getKitabLocalizedText(
          point.evidence,
          languageField,
        );
        if (!text && !arabicText && !pointEvidence) return null;

        return (
          <View
            key={`point-${index}`}
            style={[
              styles.pointCard,
              {
                backgroundColor:
                  theme.colors.elevation?.level1 || theme.colors.surface,
                borderColor: theme.colors.outlineVariant,
              },
            ]}
          >
            <View
              style={[
                styles.pointNumber,
                { backgroundColor: theme.colors.secondaryContainer },
              ]}
            >
              <Text
                style={[styles.pointNumberText, { color: theme.colors.primary }]}
              >
                {String(index + 1).padStart(2, "0")}
              </Text>
            </View>
            <View style={styles.pointText}>
              {arabicText ? (
                <Text
                  style={[
                    styles.bodyText,
                    styles.arabicText,
                    { color: theme.colors.onSurface },
                  ]}
                >
                  {arabicText}
                </Text>
              ) : null}
              {text ? (
                <Text
                  style={[
                    styles.bodyText,
                    {
                      color: theme.colors.onSurfaceVariant,
                      textAlign,
                      writingDirection: writingDir,
                    },
                  ]}
                >
                  {text}
                </Text>
              ) : null}
              <ConfidenceBadge
                value={confidence}
                languageField={languageField}
                theme={theme}
              />
              {pointEvidence ? (
                <Text
                  style={[
                    styles.evidenceText,
                    {
                      color: theme.colors.onSurfaceVariant,
                      textAlign,
                      writingDirection: writingDir,
                    },
                  ]}
                >
                  {pointEvidence}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function TimelineContent({ items, languageField, theme, textAlign, writingDir }) {
  return (
    <View style={styles.timeline}>
      {items
        .filter((item) => hasSelectedLanguageContent(item.event, languageField))
        .map((item, index) => {
          const event = getKitabLocalizedText(item.event, languageField);
          const period = getLocalizedPeriod(item.period, languageField);
          const date =
            languageField === "english"
              ? getKitabLocalizedText(item.approximate_date, languageField)
              : "";
          const source =
            languageField === "english"
              ? getKitabLocalizedText(item.source, languageField)
              : "";

          return (
            <View key={`timeline-${index}`} style={styles.timelineItem}>
              <View style={styles.timelineTrack}>
                <View
                  style={[
                    styles.timelineDot,
                    { backgroundColor: theme.colors.primary },
                  ]}
                />
                {index < items.length - 1 ? (
                  <View
                    style={[
                      styles.timelineLine,
                      { backgroundColor: theme.colors.outlineVariant },
                    ]}
                  />
                ) : null}
              </View>
              <View style={styles.timelineBody}>
                <Text
                  style={[
                    styles.timelinePeriod,
                    { color: theme.colors.primary, textAlign, writingDirection: writingDir },
                  ]}
                >
                  {period}
                </Text>
                {date ? (
                  <Text
                    style={[
                      styles.timelineDate,
                      { color: theme.colors.onSurfaceVariant },
                    ]}
                  >
                    {date}
                  </Text>
                ) : null}
                <Text
                  style={[
                    styles.bodyText,
                    {
                      color: theme.colors.onSurface,
                      textAlign,
                      writingDirection: writingDir,
                    },
                  ]}
                >
                  {event}
                </Text>
                <ConfidenceBadge
                  value={item.confidence}
                  languageField={languageField}
                  theme={theme}
                />
                {source ? (
                  <Text
                    style={[
                      styles.evidenceText,
                      { color: theme.colors.onSurfaceVariant },
                    ]}
                  >
                    {source}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
    </View>
  );
}

function SeeratDataTree({
  value,
  field,
  languageField,
  theme,
  textAlign,
  writingDir,
  path = "root",
}) {
  if (value === undefined || value === null || value === "") return null;

  if (Array.isArray(value)) {
    const items = value.filter((item) =>
      hasSelectedLanguageContent(item, languageField),
    );
    if (items.length === 0) return null;
    return (
      <View style={styles.dataArray}>
        {items.map((item, index) => (
          <View
            key={`${path}-${index}`}
            style={[
              styles.dataArrayItem,
              {
                backgroundColor:
                  theme.colors.elevation?.level1 || theme.colors.surface,
                borderColor: theme.colors.outlineVariant,
              },
            ]}
          >
            <SeeratDataTree
              value={item}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
              path={`${path}-${index}`}
            />
          </View>
        ))}
      </View>
    );
  }

  if (typeof value === "number") {
    return (
      <Text style={[styles.bodyText, { color: theme.colors.onSurfaceVariant }]}>
        {String(value)}
      </Text>
    );
  }

  if (typeof value === "string") {
    const explicitLanguage = field?.match(/_(english|pashto|dari|arabic)$/)?.[1];
    if (
      explicitLanguage &&
      explicitLanguage !== languageField &&
      field !== "name_arabic"
    ) {
      return null;
    }
    const text = getFieldText(value, field, languageField);
    if (!text) return null;
    return (
      <Text
        style={[
          styles.bodyText,
          {
            color: theme.colors.onSurfaceVariant,
            textAlign,
            writingDirection: writingDir,
          },
        ]}
      >
        {text}
      </Text>
    );
  }

  if (typeof value !== "object") return null;

  const localized = getKitabLocalizedText(value, languageField);
  const hasLanguageFields = LANGUAGE_KEYS.some((key) => key in value);
  const otherEntries = Object.entries(value).filter(([key]) => {
    if (key === "id" || LANGUAGE_KEYS.includes(key)) return false;
    if (hasLanguageFields && key === "term") return false;
    if (key.endsWith("_i18n")) return true;
    const explicitLanguage = key.match(/_(english|pashto|dari|arabic)$/)?.[1];
    if (explicitLanguage) {
      return explicitLanguage === languageField || key === "name_arabic";
    }
    if (`${key}_i18n` in value) return false;
    return true;
  });
  const isLocalizedLeaf =
    hasLanguageFields &&
    otherEntries.length === 0 &&
    (typeof localized === "string" || Array.isArray(localized));

  if (isLocalizedLeaf) {
    return (
      <SeeratDataTree
        value={localized}
        languageField={languageField}
        theme={theme}
        textAlign={textAlign}
        writingDir={writingDir}
        path={`${path}-localized`}
      />
    );
  }

  return (
    <View style={styles.dataObject}>
      {typeof localized === "string" && localized ? (
        <Text
          style={[
            styles.bodyText,
            styles.dataObjectTitle,
            {
              color: theme.colors.onSurface,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {localized}
        </Text>
      ) : null}
      {otherEntries.map(([key, item]) => {
        const itemHasContent =
          (key === "name" || key === "name_arabic") &&
          typeof item === "string"
            ? Boolean(item)
            : hasSelectedLanguageContent(item, languageField) ||
              (key === "period" && Boolean(getLocalizedPeriod(item, languageField))) ||
              (key === "confidence" && Boolean(getConfidenceLabel(item, languageField)));
        if (!itemHasContent) return null;
        const label = getFieldLabel(key.replace(/_i18n$/, ""), languageField);
        return (
          <View key={`${path}-${key}`} style={styles.dataField}>
            {key !== "name" ? (
              <Text
                style={[
                  styles.dataLabel,
                  {
                    color: theme.colors.primary,
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
              >
                {label}
              </Text>
            ) : null}
            <SeeratDataTree
              value={item}
              field={key}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
              path={`${path}-${key}`}
            />
          </View>
        );
      })}
    </View>
  );
}

function buildRows(languageField) {
  const chapters = seerat.main_sections.map((section, index) => {
    const title = getSectionTitle(section, index, languageField);
    const searchText = [
      title,
      getKitabLocalizedText(section.intro, languageField),
      ...(section.points || []).map((point) =>
        getKitabLocalizedText(point, languageField),
      ),
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
    return {
      id: `chapter-${index}`,
      kind: "chapter",
      title,
      section,
      index,
      searchText,
      subtitle:
        getKitabLocalizedText(section.intro, languageField) ||
        getKitabLocalizedText(section.points?.[0], languageField),
      count: (section.points || []).filter((point) =>
        hasSelectedLanguageContent(point, languageField),
      ).length,
    };
  });

  const supportingRows = SUPPLEMENTAL_SECTIONS.map((section) => ({
    id: section.id,
    kind: section.kind,
    title: PAGE_TEXT[languageField][section.label],
    value: seerat[section.id],
    searchText: PAGE_TEXT[languageField][section.label].toLocaleLowerCase(),
    count: Array.isArray(seerat[section.id]) ? seerat[section.id].length : 0,
  })).filter((row) => hasSelectedLanguageContent(row.value, languageField));

  return [
    ...chapters,
    ...(supportingRows.length
      ? [
          {
            id: "supporting-heading",
            kind: "heading",
            title: PAGE_TEXT[languageField].additional,
            searchText: "",
          },
          ...supportingRows,
        ]
      : []),
  ];
}

export default function SeeratUnNabiPage() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const appLanguage = useAppLanguageStore((state) => state.language);
  const languageField = useInfoBookLanguageStore(
    (state) => state.translationLanguage,
  );
  const initialized = useInfoBookLanguageStore((state) => state.initialized);
  const initializeInfoBookLanguage = useInfoBookLanguageStore(
    (state) => state.initializeInfoBookLanguage,
  );
  const setTranslationLanguage = useInfoBookLanguageStore(
    (state) => state.setTranslationLanguage,
  );
  const [search, setSearch] = useState("");
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const text = PAGE_TEXT[languageField] || PAGE_TEXT.english;
  const textAlign = getTextAlignment(languageField);
  const writingDir = getWritingDirection(languageField);
  const interfaceWritingDir = getWritingDirection(appLanguage);
  const description = getKitabLocalizedText(
    seerat.description,
    languageField,
  );

  useEffect(() => {
    initializeInfoBookLanguage(appLanguage);
  }, [appLanguage, initializeInfoBookLanguage]);

  const rows = useMemo(() => buildRows(languageField), [languageField]);
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return rows;
    const matches = rows.filter(
      (row) =>
        row.kind !== "heading" && row.searchText.includes(query),
    );
    const chapters = matches.filter((row) => row.kind === "chapter");
    const supportingRows = matches.filter((row) => row.kind !== "chapter");
    return [
      ...chapters,
      ...(supportingRows.length
        ? [
            {
              id: "supporting-heading",
              kind: "heading",
              title: text.additional,
              searchText: "",
            },
            ...supportingRows,
          ]
        : []),
    ];
  }, [rows, search, text.additional]);

  const toggleRow = useCallback((rowId) => {
    setExpandedRowId((current) => (current === rowId ? null : rowId));
  }, []);

  const renderItem = useCallback(
    ({ item }) => {
      if (item.kind === "heading") {
        return (
          <Text
            style={[
              styles.supportingHeading,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {item.title}
          </Text>
        );
      }
      const expanded = expandedRowId === item.id;
      if (item.kind === "chapter") {
        return (
          <SeeratDisclosure
            title={item.title || `${text.section} ${item.index + 1}`}
            subtitle={expanded ? "" : item.subtitle}
            badge={item.count}
            expanded={expanded}
            onPress={() => toggleRow(item.id)}
            accessibilityLabel={
              expanded ? text.collapse : `${text.expand}: ${item.title}`
            }
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          >
            <ChapterContent
              section={item.section}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          </SeeratDisclosure>
        );
      }

      return (
        <SeeratDisclosure
          title={item.title}
          badge={item.count || undefined}
          expanded={expanded}
          onPress={() => toggleRow(item.id)}
          theme={theme}
          textAlign={textAlign}
          writingDir={writingDir}
        >
          {item.kind === "timeline" ? (
            <TimelineContent
              items={item.value}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          ) : (
            <SeeratDataTree
              value={item.value}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
              path={item.id}
            />
          )}
        </SeeratDisclosure>
      );
    },
    [
      expandedRowId,
      languageField,
      text,
      textAlign,
      theme,
      toggleRow,
      writingDir,
    ],
  );

  const keyExtractor = useCallback((item) => item.id, []);
  const languageOptions = useMemo(
    () =>
      INFO_BOOK_LANGUAGES.map((value) => ({
        value,
        label: LANGUAGE_NAMES[languageField][value],
        icon: "translate",
      })),
    [languageField],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.listHeader}>
        <View
          style={[
            styles.hero,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <View style={styles.heroTopRow}>
            <View
              style={[
                styles.heroIcon,
                { backgroundColor: theme.colors.primaryContainer },
              ]}
            >
              <MaterialCommunityIcons
                name="book-open-page-variant"
                size={25}
                color={theme.colors.onPrimaryContainer || theme.colors.primary}
              />
            </View>
            <View
              style={[
                styles.heroCount,
                { backgroundColor: theme.colors.secondaryContainer },
              ]}
            >
              <Text
                style={[
                  styles.heroCountText,
                  { color: theme.colors.onSecondaryContainer },
                ]}
              >
                {`${seerat.main_sections.length} ${text.sections}`}
              </Text>
            </View>
          </View>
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
            {text.title}
          </Text>
          <Text
            style={[
              styles.heroSubtitle,
              {
                color: theme.colors.primary,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {text.overview}
          </Text>
          {description ? (
            <Text
              numberOfLines={descriptionExpanded ? undefined : 3}
              style={[
                styles.heroDescription,
                {
                  color: theme.colors.onSurfaceVariant,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {description}
            </Text>
          ) : null}
          {description ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: descriptionExpanded }}
              onPress={() => setDescriptionExpanded((current) => !current)}
              style={styles.readMore}
            >
              <Text style={[styles.readMoreText, { color: theme.colors.primary }]}>
                {descriptionExpanded ? text.readLess : text.readMore}
              </Text>
            </Pressable>
          ) : null}
        </View>
        <View
          style={[
            styles.searchWrap,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="magnify"
            size={20}
            color={theme.colors.onSurfaceVariant}
          />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={text.search}
            accessibilityLabel={text.searchLabel}
            placeholderTextColor={theme.colors.onSurfaceVariant}
            returnKeyType="search"
            autoCorrect={false}
            style={[
              styles.searchInput,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          />
          {search ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={text.clearSearch}
              onPress={() => setSearch("")}
              hitSlop={8}
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={19}
                color={theme.colors.onSurfaceVariant}
              />
            </Pressable>
          ) : null}
        </View>
        <Text
          style={[
            styles.sectionHeading,
            {
              color: theme.colors.onSurface,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {text.chapters}
        </Text>
      </View>
    ),
    [
      description,
      descriptionExpanded,
      search,
      text,
      textAlign,
      theme,
      writingDir,
    ],
  );

  if (!initialized) {
    return (
      <Animated.View
        entering={motionEntering("fadeUp", 0)}
        style={[
          styles.loading,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator color={theme.colors.primary} />
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={motionEntering("fadeUp", 0)}
      style={[
        styles.container,
        { backgroundColor: theme.colors.background },
      ]}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 6,
            backgroundColor: theme.colors.background,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text.back}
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
            size={21}
            color={theme.colors.onSurface}
          />
        </Pressable>
        <Text
          numberOfLines={1}
          style={[
            styles.headerTitle,
            {
              color: theme.colors.onSurface,
              writingDirection: writingDir,
              textAlign,
            },
          ]}
        >
          {text.title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text.chooseLanguage}
          onPress={() => setLanguagePickerVisible(true)}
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
            color={theme.colors.primary}
          />
        </Pressable>
      </View>

      <FlatList
        data={filteredRows}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        extraData={expandedRowId}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <Text
            style={[
              styles.emptyText,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {text.noResults}
          </Text>
        }
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: insets.top + 62,
            paddingBottom: insets.bottom + 32,
          },
        ]}
        ItemSeparatorComponent={ListSeparator}
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        removeClippedSubviews={Platform.OS === "android"}
      />

      <FloatingLanguagePickerModal
        visible={languagePickerVisible}
        title={text.chooseLanguage}
        options={languageOptions}
        selectedValue={languageField}
        onSelect={setTranslationLanguage}
        onClose={() => setLanguagePickerVisible(false)}
        writingDirection={interfaceWritingDir}
        textAlign={getTextAlignment(appLanguage)}
      />
    </Animated.View>
  );
}

function ListSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  container: {
    flex: 1,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 2,
    minHeight: 60,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
  },
  listHeader: {
    gap: 14,
    marginBottom: 16,
  },
  hero: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 18,
    gap: 10,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCount: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  heroCountText: {
    fontSize: 11,
    fontWeight: "700",
  },
  heroTitle: {
    fontSize: 25,
    fontWeight: "800",
    lineHeight: 33,
  },
  heroSubtitle: {
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 21,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 22,
  },
  readMore: {
    alignSelf: "flex-start",
    paddingVertical: 4,
  },
  readMoreText: {
    fontSize: 13,
    fontWeight: "700",
  },
  searchWrap: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 13,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 0,
    fontSize: 14,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 2,
  },
  supportingHeading: {
    fontSize: 18,
    fontWeight: "800",
    paddingTop: 10,
    paddingBottom: 2,
  },
  separator: {
    height: 10,
  },
  disclosure: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    overflow: "hidden",
  },
  disclosureHeader: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  disclosureIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  disclosureText: {
    flex: 1,
    gap: 4,
  },
  disclosureTitle: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
  },
  disclosureSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  countBadge: {
    minWidth: 27,
    height: 27,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  countText: {
    fontSize: 11,
    fontWeight: "700",
  },
  disclosureContent: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  chapterContent: {
    gap: 12,
  },
  introText: {
    fontSize: 14,
    lineHeight: 22,
  },
  sourceCallout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 13,
  },
  sourceCalloutText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
  },
  pointCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 11,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  pointNumber: {
    width: 30,
    height: 30,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  pointNumberText: {
    fontSize: 11,
    fontWeight: "800",
  },
  pointText: {
    flex: 1,
    gap: 9,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
  },
  arabicText: {
    fontSize: 19,
    lineHeight: 33,
    textAlign: "right",
    writingDirection: "rtl",
  },
  confidenceBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  confidenceText: {
    fontSize: 11,
    fontWeight: "700",
  },
  evidenceText: {
    fontSize: 12,
    lineHeight: 18,
    fontStyle: "italic",
  },
  timeline: {
    gap: 3,
  },
  timelineItem: {
    flexDirection: "row",
    gap: 12,
  },
  timelineTrack: {
    width: 14,
    alignItems: "center",
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 5,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    minHeight: 24,
    marginTop: 3,
  },
  timelineBody: {
    flex: 1,
    gap: 7,
    paddingBottom: 17,
  },
  timelinePeriod: {
    fontSize: 12,
    fontWeight: "800",
  },
  timelineDate: {
    fontSize: 11,
    fontWeight: "600",
  },
  dataArray: {
    gap: 9,
  },
  dataArrayItem: {
    padding: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dataObject: {
    gap: 11,
  },
  dataObjectTitle: {
    fontWeight: "700",
  },
  dataField: {
    gap: 5,
  },
  dataLabel: {
    fontSize: 11,
    fontWeight: "800",
  },
  emptyText: {
    paddingVertical: 28,
    fontSize: 14,
  },
});
