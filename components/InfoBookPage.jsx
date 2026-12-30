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
import Animated from "react-native-reanimated";
import { motionEntering } from "./AnimationEngine";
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
  "common mistakes": {
    pashto: "عامې تېروتنې",
    dari: "اشتباهات رایج",
    arabic: "الأخطاء الشائعة",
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
  "quran reference index": {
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
  "section index": {
    pashto: "د برخو لړلیک",
    dari: "فهرست بخش‌ها",
    arabic: "فهرس الأقسام",
  },
  "madhhab difference guide": {
    pashto: "د فقهي مذهبونو د اختلاف لارښود",
    dari: "راهنمای اختلاف مذاهب فقهی",
    arabic: "دليل اختلاف المذاهب",
  },
  "catalogue scope": {
    pashto: "د نوملړ حدود",
    dari: "دامنهٔ فهرست",
    arabic: "نطاق الفهرس",
  },
  section: { pashto: "برخه", dari: "بخش", arabic: "القسم" },
  details: { pashto: "جزئیات", dari: "جزئیات", arabic: "تفاصيل" },
  "more details": {
    pashto: "نور جزئیات",
    dari: "جزئیات بیشتر",
    arabic: "مزيد من التفاصيل",
  },
  "less details": {
    pashto: "لږ جزئیات",
    dari: "جزئیات کمتر",
    arabic: "تفاصيل أقل",
  },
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
  full: { pashto: "بشپړ", dari: "کامل", arabic: "كامل" },
  transliteration: { pashto: "لاتیني لیکدود", dari: "آوانویسی", arabic: "النقل الصوتي" },
  "transliteration lines": {
    pashto: "د لاتیني لیکدود کرښې",
    dari: "سطرهای آوانویسی",
    arabic: "أسطر النقل الصوتي",
  },
  "school note": { pashto: "د مذهب یادونه", dari: "یادداشت مذهب", arabic: "تنبيه المذهب" },
  meaning: { pashto: "مانا", dari: "معنا", arabic: "المعنى" },
  "meaning pashto": { pashto: "پښتو مانا", dari: "معنای پشتو", arabic: "المعنى بالبشتو" },
  "meaning dari": { pashto: "دري مانا", dari: "معنای دری", arabic: "المعنى بالدريّة" },
  "meaning english": { pashto: "انګلیسي مانا", dari: "معنای انگلیسی", arabic: "المعنى بالإنجليزية" },
  "arabic text": {
    pashto: "عربي متن",
    dari: "متن عربی",
    arabic: "النص العربي",
  },
  "after adhan dua": {
    pashto: "له اذان وروسته دعا",
    dari: "دعای پس از اذان",
    arabic: "الدعاء بعد الأذان",
  },
  "complete fajr adhan arabic lines": {
    pashto: "د فجر د اذان بشپړ عربي متن",
    dari: "متن کامل عربی اذان صبح",
    arabic: "النص العربي الكامل لأذان الفجر",
  },
  "complete fajr adhan note": {
    pashto: "د فجر د اذان یادونه",
    dari: "یادداشت اذان صبح",
    arabic: "ملاحظة أذان الفجر",
  },
  "complete fajr adhan translation dari lines": {
    pashto: "د فجر د اذان د دري ژباړې کرښې",
    dari: "سطرهای ترجمهٔ دری اذان صبح",
    arabic: "أسطر الترجمة الدرية لأذان الفجر",
  },
  "complete fajr adhan translation english lines": {
    pashto: "د فجر د اذان د انګلیسي ژباړې کرښې",
    dari: "سطرهای ترجمهٔ انگلیسی اذان صبح",
    arabic: "أسطر الترجمة الإنجليزية لأذان الفجر",
  },
  "complete fajr adhan translation pashto lines": {
    pashto: "د فجر د اذان د پښتو ژباړې کرښې",
    dari: "سطرهای ترجمهٔ پشتوی اذان صبح",
    arabic: "أسطر الترجمة البشتوية لأذان الفجر",
  },
  "complete fajr adhan transliteration lines": {
    pashto: "د فجر د اذان د لاتیني لیکدود کرښې",
    dari: "سطرهای آوانویسی اذان صبح",
    arabic: "أسطر النقل الصوتي لأذان الفجر",
  },
  "fajr addition position": {
    pashto: "د فجر د زیاتونې ځای",
    dari: "جای عبارت افزوده در اذان صبح",
    arabic: "موضع الزيادة في أذان الفجر",
  },
  "fajr addition translation": {
    pashto: "د فجر د زیاتونې ژباړه",
    dari: "ترجمهٔ عبارت افزوده در اذان صبح",
    arabic: "ترجمة الزيادة في أذان الفجر",
  },
  "fajr addition transliteration": {
    pashto: "د فجر د زیاتونې لاتیني لیکدود",
    dari: "آوانویسی عبارت افزوده در اذان صبح",
    arabic: "النقل الصوتي للزيادة في أذان الفجر",
  },
  "hadith reference": {
    pashto: "حدیثي سرچینه",
    dari: "ارجاع حدیث",
    arabic: "مرجع الحديث",
  },
  "iqamah variants": {
    pashto: "د اقامت بېلابېلې بڼې",
    dari: "صورت‌های گوناگون اقامه",
    arabic: "صيغ الإقامة المختلفة",
  },
  issues: { pashto: "مسائل", dari: "مسائل", arabic: "المسائل" },
  "legacy section": {
    pashto: "پخوانۍ برخه",
    dari: "بخش پیشین",
    arabic: "القسم السابق",
  },
  "onefold arabic lines": {
    pashto: "د یوځلي اقامت عربي کرښې",
    dari: "سطرهای عربی اقامهٔ یک‌باره",
    arabic: "أسطر الإقامة المفردة بالعربية",
  },
  "onefold note": {
    pashto: "د یوځلي اقامت یادونه",
    dari: "یادداشت اقامهٔ یک‌باره",
    arabic: "ملاحظة الإقامة المفردة",
  },
  "onefold translation dari lines": {
    pashto: "د یوځلي اقامت د دري ژباړې کرښې",
    dari: "سطرهای ترجمهٔ دری اقامهٔ یک‌باره",
    arabic: "أسطر الترجمة الدرية للإقامة المفردة",
  },
  "onefold translation english lines": {
    pashto: "د یوځلي اقامت د انګلیسي ژباړې کرښې",
    dari: "سطرهای ترجمهٔ انگلیسی اقامهٔ یک‌باره",
    arabic: "أسطر الترجمة الإنجليزية للإقامة المفردة",
  },
  "onefold translation pashto lines": {
    pashto: "د یوځلي اقامت د پښتو ژباړې کرښې",
    dari: "سطرهای ترجمهٔ پشتوی اقامهٔ یک‌باره",
    arabic: "أسطر الترجمة البشتوية للإقامة المفردة",
  },
  "onefold transliteration lines": {
    pashto: "د یوځلي اقامت د لاتیني لیکدود کرښې",
    dari: "سطرهای آوانویسی اقامهٔ یک‌باره",
    arabic: "أسطر النقل الصوتي للإقامة المفردة",
  },
  principle: {
    pashto: "اصل",
    dari: "اصل",
    arabic: "المبدأ",
  },
  "response guidance": {
    pashto: "د ځواب لارښود",
    dari: "راهنمای پاسخ",
    arabic: "إرشادات الإجابة",
  },
  "response to hayya": {
    pashto: "د حيّ على په ځواب کې",
    dari: "پاسخ به «حیّ علی»",
    arabic: "الرد على «حي على»",
  },
  "source note": {
    pashto: "د سرچینې یادونه",
    dari: "یادداشت منبع",
    arabic: "ملاحظة المصدر",
  },
  "source references": {
    pashto: "د سرچینو حوالې",
    dari: "ارجاعات منابع",
    arabic: "إحالات المصادر",
  },
  "timing note": {
    pashto: "د وخت یادونه",
    dari: "یادداشت زمان",
    arabic: "ملاحظة التوقيت",
  },
  "translation dari lines": {
    pashto: "د دري ژباړې کرښې",
    dari: "سطرهای ترجمهٔ دری",
    arabic: "أسطر الترجمة الدرية",
  },
  "translation english lines": {
    pashto: "د انګلیسي ژباړې کرښې",
    dari: "سطرهای ترجمهٔ انگلیسی",
    arabic: "أسطر الترجمة الإنجليزية",
  },
  "translation pashto lines": {
    pashto: "د پښتو ژباړې کرښې",
    dari: "سطرهای ترجمهٔ پشتو",
    arabic: "أسطر الترجمة البشتوية",
  },
  "twofold variant note": {
    pashto: "د دوه ځلي بڼې یادونه",
    dari: "یادداشت صورت دوگانه",
    arabic: "ملاحظة الصيغة المثناة",
  },
  variants: {
    pashto: "بېلابېلې بڼې",
    dari: "صورت‌های گوناگون",
    arabic: "الصيغ المختلفة",
  },
  warning: {
    pashto: "خبرداری",
    dari: "هشدار",
    arabic: "تحذير",
  },
  "battle vs campaign": {
    pashto: "د غزا او پوځي لښکرکښۍ توپیر",
    dari: "تفاوت غزوه و لشکرکشی",
    arabic: "الفرق بين الغزوة والحملة",
  },
  "baʿth": { pashto: "بعثت", dari: "بعثت", arabic: "البعثة" },
  changes: { pashto: "بدلونونه", dari: "تغییرات", arabic: "التغييرات" },
  "chronology status": {
    pashto: "د تاریخي ترتیب حالت",
    dari: "وضعیت ترتیب زمانی",
    arabic: "حالة التسلسل الزمني",
  },
  "classification guide": {
    pashto: "د ډلبندۍ لارښود",
    dari: "راهنمای دسته‌بندی",
    arabic: "دليل التصنيف",
  },
  "combat classification": {
    pashto: "د جګړې ډلبندي",
    dari: "دسته‌بندی نبرد",
    arabic: "تصنيف القتال",
  },
  "counting note": {
    pashto: "د شمېرنې یادونه",
    dari: "یادداشت شمارش",
    arabic: "ملاحظة العد",
  },
  "counting variants": {
    pashto: "د شمېرنې بېلابېلې طریقې",
    dari: "روش‌های گوناگون شمارش",
    arabic: "اختلاف طرق العد",
  },
  destination: { pashto: "موخه", dari: "مقصد", arabic: "الوجهة" },
  "early madinah expeditions": {
    pashto: "د مدینې لومړني پوځي سفرونه",
    dari: "لشکرکشی‌های نخست مدینه",
    arabic: "سرايا المدينة الأولى",
  },
  "enumeration basis": {
    pashto: "د شمېرنې بنسټ",
    dari: "مبنای شمارش",
    arabic: "أساس العد",
  },
  "evidence basis": {
    pashto: "د دلیل بنسټ",
    dari: "مبنای شواهد",
    arabic: "أساس الأدلة",
  },
  example: { pashto: "بېلګه", dari: "نمونه", arabic: "مثال" },
  "final prophetic expedition": {
    pashto: "د رسول الله ﷺ وروستی پوځي سفر",
    dari: "آخرین لشکرکشی پیامبر ﷺ",
    arabic: "آخر غزوة للنبي ﷺ",
  },
  ghazwah: { pashto: "غزوه", dari: "غزوه", arabic: "غزوة" },
  language: { pashto: "ژبه", dari: "زبان", arabic: "اللغة" },
  metadata: {
    pashto: "د نسخې معلومات",
    dari: "اطلاعات نسخه",
    arabic: "بيانات النسخة",
  },
  "other major events scope": {
    pashto: "د نورو مهمو پېښو حدود",
    dari: "دامنه رویدادهای مهم دیگر",
    arabic: "نطاق الأحداث المهمة الأخرى",
  },
  relevance: { pashto: "اړوندوالی", dari: "ارتباط", arabic: "الأهمية" },
  "reported count": {
    pashto: "روایت شوی شمېر",
    dari: "شمار گزارش‌شده",
    arabic: "العدد المنقول",
  },
  "revision date": {
    pashto: "د بیاکتنې نېټه",
    dari: "تاریخ بازبینی",
    arabic: "تاريخ المراجعة",
  },
  "revision metadata": {
    pashto: "د بیاکتنې معلومات",
    dari: "اطلاعات بازبینی",
    arabic: "بيانات المراجعة",
  },
  "multilingual translation policy": {
    pashto: "د څوژبنۍ ژباړې تګلاره",
    dari: "سیاست ترجمهٔ چندزبانه",
    arabic: "سياسة الترجمة متعددة اللغات",
  },
  sariyyah: { pashto: "سریه", dari: "سریه", arabic: "سرية" },
  "schema version": {
    pashto: "د جوړښت نسخه",
    dari: "نسخه ساختار",
    arabic: "إصدار البنية",
  },
  "section titles": {
    pashto: "د برخو سرلیکونه",
    dari: "عنوان بخش‌ها",
    arabic: "عناوين الأقسام",
  },
  "source links": {
    pashto: "د سرچینو تړوني",
    dari: "پیوندهای منابع",
    arabic: "روابط المصادر",
  },
  "source urls": {
    pashto: "د سرچینو وېب‌پتې",
    dari: "نشانی‌های منابع",
    arabic: "روابط المصادر",
  },
  "traditional sequence number": {
    pashto: "د دودیز ترتیب شمېره",
    dari: "شماره ترتیب سنتی",
    arabic: "رقم الترتيب التقليدي",
  },
  "what is counted": {
    pashto: "د شمېرنې معیار",
    dari: "معیار شمارش",
    arabic: "معيار العد",
  },
};

const getKitabLabel = (label, languageField) => {
  if (languageField === "english") return label;
  const key = label
    .toLocaleLowerCase()
    .replaceAll("_", " ")
    .replace(/['’]/g, "");
  return KITAB_LABELS[key]?.[languageField] || label;
};

const getLocalizedKitabLabel = (label, languageField) =>
  label && typeof label === "object"
    ? getKitabLocalizedText(label, languageField) || getKitabLabel("Section", languageField)
    : getKitabLabel(label, languageField);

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
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 6,
            flexDirection: writingDir === "rtl" ? "row-reverse" : "row",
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
            name={writingDir === "rtl" ? "arrow-right" : "arrow-left"}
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
    </Animated.View>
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
  const title =
    getKitabLocalizedText(section.section_titles, languageField) ||
    getKitabLocalizedText(section.title, languageField) ||
    getLocalizedInfoSectionTitle(bookId, section.section, languageField);
  const sourceTitle =
    section.section_titles?.english ||
    section.title?.english ||
    section.section ||
    "";
  const isStepSection =
    /step|how to perform|خطوة بخطوة|گام به گام|گام‌به‌گام/iu.test(
      sourceTitle,
    );
  const visiblePoints = (section.points || []).filter((point) =>
    hasSelectedLanguageContent(point, languageField),
  );

  return (
    <View
      style={[
        styles.section,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <View
        style={[
          styles.sectionHeading,
          {
            borderBottomColor: theme.colors.outlineVariant,
            flexDirection: writingDir === "rtl" ? "row-reverse" : "row",
          },
        ]}
      >
        <View
          style={[
            styles.sectionNumberBadge,
            { backgroundColor: `${theme.colors.primary}18` },
          ]}
        >
          <Text style={[styles.sectionNumber, { color: theme.colors.primary }]}>
            {String(index + 1).padStart(2, "0")}
          </Text>
        </View>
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
        <View
          style={[
            styles.evidenceRow,
            { flexDirection: writingDir === "rtl" ? "row-reverse" : "row" },
          ]}
        >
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
                textAlign,
                writingDirection: writingDir,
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
                    flexDirection:
                      writingDir === "rtl" ? "row-reverse" : "row",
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
              {translatedPoint &&
              (translatedPoint !== arabicPoint || languageField === "arabic") ? (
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

function ArabicTextContent({ value, theme }) {
  const lines = (Array.isArray(value) ? value : [value]).filter(
    (line) => typeof line === "string" && line.trim(),
  );
  if (!lines.length) return null;

  return (
    <View style={styles.arabicTextLines}>
      {lines.map((line, index) => (
        <Text
          key={`${index}-${line.slice(0, 24)}`}
          style={[styles.arabicPoint, { color: theme.colors.onSurface }]}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}

function stripStepPrefix(value) {
  return typeof value === "string"
    ? value.replace(/^\s*[0-9٠-٩۰-۹]+\s*[-.)–]\s*/u, "")
    : value;
}

export function InfoDataSection({
  title,
  value,
  languageField,
  theme,
  textAlign,
  writingDir,
  selectedLanguageValue = false,
}) {
  const [expanded, setExpanded] = useState(false);
  if (
    value === undefined ||
    value === null ||
    value === "" ||
    (!selectedLanguageValue &&
      !hasSelectedLanguageContent(value, languageField))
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
      {getLocalizedKitabLabel(title, languageField)}
    </Text>
  );

  return (
    <View
      style={[
        styles.dataSection,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      {collapsible ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${getLocalizedKitabLabel(title, languageField)} (${value.length})`}
          onPress={() => setExpanded((current) => !current)}
          style={({ pressed }) => [
            styles.collapsibleHeading,
            {
              opacity: pressed ? 0.75 : 1,
              flexDirection: writingDir === "rtl" ? "row-reverse" : "row",
            },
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
          selectedLanguageValue={selectedLanguageValue}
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
  selectedLanguageValue = false,
}) {
  const isArabicTextField =
    label === "arabic_lines" ||
    label === "arabic_text" ||
    label === "full_arabic" ||
    label.endsWith("_arabic_lines") ||
    label.endsWith("_arabic_text");
  const isTransliterationField = label.includes("transliteration");
  if (isTransliterationField && languageField !== "english") return null;
  const explicitLanguage =
    label.match(/_(english|pashto|dari|arabic)(?:_lines)?$/)?.[1] ||
    (isArabicTextField ? "arabic" : null);
  if (
    explicitLanguage &&
    explicitLanguage !== languageField &&
    !(explicitLanguage === "arabic" && label === "full_arabic")
  ) {
    return null;
  }
  if (
    !explicitLanguage &&
    !isArabicTextField &&
    !isTransliterationField &&
    !selectedLanguageValue &&
    !hasSelectedLanguageContent(value, languageField)
  ) {
    return null;
  }

  return (
    <View style={styles.dataField}>
      {label !== "arabic_text" ? (
        <Text
          style={[
            styles.fieldLabel,
            writingDir === "rtl" && styles.fieldLabelRtl,
            {
              color: theme.colors.primary,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {getKitabLabel(
            formatFieldLabel(
              explicitLanguage && !label.endsWith("_lines")
                ? label.replace(/_(english|pashto|dari|arabic)$/, "")
                : label,
            ),
            languageField,
          )}
        </Text>
      ) : null}
      {isArabicTextField ? (
        <ArabicTextContent value={value} theme={theme} />
      ) : explicitLanguage && typeof value === "string" ? (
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
            selectedLanguageValue={
              selectedLanguageValue || Boolean(explicitLanguage) || isTransliterationField
            }
          />
        ) : (
          <InfoStructuredData
            value={value}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
            selectedLanguageValue={
              selectedLanguageValue || Boolean(explicitLanguage) || isTransliterationField
            }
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
  selectedLanguageValue = false,
}) {
  if (!Array.isArray(value)) {
    return (
      <InfoStructuredData
        value={value}
        languageField={languageField}
        theme={theme}
        textAlign={textAlign}
        writingDir={writingDir}
        selectedLanguageValue={selectedLanguageValue}
      />
    );
  }

  const steps = value
    .map((item, index) => {
      const localizedText = selectedLanguageValue && typeof item === "string"
        ? item
        : getKitabLocalizedText(item, languageField);
      return {
        number:
          item && typeof item === "object" && Number.isFinite(item.number)
            ? item.number
            : index + 1,
        text: localizedText,
      };
    })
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
              flexDirection: writingDir === "rtl" ? "row-reverse" : "row",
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
          selectedLanguageValue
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
          selectedLanguageValue={selectedLanguageValue}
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
    if (!localizedValue) return null;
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
            selectedLanguageValue={selectedLanguageValue}
          />
        ))}
    </View>
  );
}

export function InfoReferenceSection(props) {
  const { title, value, languageField, theme, textAlign, writingDir } = props;
  const [expanded, setExpanded] = useState(false);
  if (!value) return null;
  const references = (Array.isArray(value) ? value : [value])
    .map((item) => getLocalizedInfoReference(item, languageField))
    .filter((item) => typeof item === "string" && item.trim());
  if (!references.length) return null;
  const collapsible = references.length >= 8;

  return (
    <View
      style={[
        styles.dataSection,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      {collapsible ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${getLocalizedKitabLabel(title, languageField)} (${references.length})`}
          onPress={() => setExpanded((current) => !current)}
          style={({ pressed }) => [
            styles.referenceHeading,
            {
              opacity: pressed ? 0.75 : 1,
              flexDirection: writingDir === "rtl" ? "row-reverse" : "row",
            },
          ]}
        >
          <MaterialCommunityIcons
            name="book-open-outline"
            size={17}
            color={theme.colors.primary}
          />
          <Text
            style={[
              styles.dataHeading,
              { color: theme.colors.primary, flex: 1, textAlign, writingDirection: writingDir },
            ]}
          >
            {getLocalizedKitabLabel(title, languageField)}
          </Text>
          <Text style={[styles.itemCount, { color: theme.colors.primary }]}>
            {references.length}
          </Text>
          <MaterialCommunityIcons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={22}
            color={theme.colors.onSurfaceVariant}
          />
        </Pressable>
      ) : (
        <View
          style={[
            styles.referenceHeading,
            { flexDirection: writingDir === "rtl" ? "row-reverse" : "row" },
          ]}
        >
          <MaterialCommunityIcons
            name="book-open-outline"
            size={17}
            color={theme.colors.primary}
          />
          <Text
            style={[
              styles.dataHeading,
              { color: theme.colors.primary, textAlign, writingDirection: writingDir },
            ]}
          >
            {getLocalizedKitabLabel(title, languageField)}
          </Text>
        </View>
      )}
      {(!collapsible || expanded) ? (
        <View style={styles.referenceList}>
          {references.map((reference, index) => (
            <View
              key={`${index}-${reference.slice(0, 40)}`}
              style={[
                styles.referenceItem,
                {
                  backgroundColor:
                    theme.colors.elevation?.level1 || theme.colors.surface,
                  borderColor: theme.colors.outlineVariant,
                },
              ]}
            >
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
                {reference}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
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
    marginBottom: 16,
    padding: 16,
    gap: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingBottom: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionNumberBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sectionNumber: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 19,
    fontWeight: "800",
    lineHeight: 28,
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
  arabicTextLines: {
    gap: 6,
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
    marginBottom: 16,
    padding: 16,
    gap: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dataHeading: {
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 27,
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
  fieldLabelRtl: {
    letterSpacing: 0,
    textTransform: "none",
  },
  referenceHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  referenceList: {
    gap: 8,
  },
  referenceItem: {
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  modalDescription: {
    paddingTop: 12,
    paddingBottom: 4,
    fontSize: 15,
    lineHeight: 25,
  },
});
