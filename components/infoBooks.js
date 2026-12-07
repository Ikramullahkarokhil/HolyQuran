import wudu from "../assets/Info/kitab_al_wudu.json";
import ghusl from "../assets/Info/kitab_al_ghusl.json";
import salah from "../assets/Info/kitab_al_salah.json";
import ghazawat from "../assets/Info/kitab_al_ghazawat.json";

export const INFO_BOOKS = [
  {
    id: "wudu",
    category: "study",
    icon: "water-outline",
    accent: "#16856f",
    accentBackground: "rgba(22, 133, 111, 0.12)",
    data: wudu,
  },
  {
    id: "ghusl",
    category: "study",
    icon: "water-sync",
    accent: "#2878b8",
    accentBackground: "rgba(40, 120, 184, 0.12)",
    data: ghusl,
  },
  {
    id: "salah",
    category: "study",
    icon: "mosque",
    accent: "#a16b20",
    accentBackground: "rgba(161, 107, 32, 0.12)",
    data: salah,
  },
  {
    id: "ghazawat",
    category: "study",
    icon: "book-open-page-variant",
    accent: "#7651a8",
    accentBackground: "rgba(118, 81, 168, 0.12)",
    data: ghazawat,
  },
];

export const getInfoLanguageField = (language) => {
  if (language === "pa" || language === "pashto") return "pashto";
  if (language === "da" || language === "dari") return "dari";
  if (language === "ar" || language === "arabic") return "arabic";
  return "english";
};

export const getLocalizedInfoText = (value, languageField = "english") => {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  return (
    value[languageField] ||
    value.english ||
    value.pashto ||
    value.dari ||
    value.arabic ||
    ""
  );
};

const SECTION_TITLES = {
  wudu: {
    "Obligatory Acts of Wudu": {
      pashto: "د اوداسه فرضونه",
      dari: "فرایض وضو",
    },
    "Sunnahs of Wudu": {
      pashto: "د اوداسه سنتونه",
      dari: "سنت‌های وضو",
    },
    Supplications: {
      pashto: "دعاګانې",
      dari: "دعاها",
    },
    "Nullifiers of Wudu": {
      pashto: "د اوداسه ماتوونکي",
      dari: "باطل‌کننده‌های وضو",
    },
    "Step-by-Step Wudu": {
      pashto: "د اوداسه ګام په ګام طریقه",
      dari: "روش وضو گام‌به‌گام",
    },
    "Wiping over Leather Socks": {
      pashto: "پر خفونو مسح کول",
      dari: "مسح بر خف‌ها",
    },
    "Dry Ablution / Tayammum": {
      pashto: "تیمم",
      dari: "تیمم",
    },
    "Common Mistakes": {
      pashto: "د اوداسه عامې تېروتنې",
      dari: "اشتباهات رایج وضو",
    },
  },
  ghusl: {
    "What Necessitates Ghusl": {
      pashto: "د غسل د واجب کېدو لاملونه",
      dari: "موارد وجوب غسل",
    },
    "Complete Ghusl — the Prophet's Way": {
      pashto: "د بشپړ غسل طریقه",
      dari: "روش غسل کامل",
    },
    "Minimum Valid Ghusl": {
      pashto: "لږ تر لږه صحیح غسل",
      dari: "حداقل غسل صحیح",
    },
    "Rulings Specific to Menstruation & Nifas": {
      pashto: "د حیض او نفاس ځانګړي احکام",
      dari: "احکام ویژه حیض و نفاس",
    },
    "Rulings of Janabah": {
      pashto: "د جنابت احکام",
      dari: "احکام جنابت",
    },
    "Washing the Deceased": {
      pashto: "د مړي غسل",
      dari: "غسل میت",
    },
    "Common Mistakes": {
      pashto: "په غسل کې عامې تېروتنې",
      dari: "اشتباهات رایج در غسل",
    },
  },
  salah: {
    "Conditions of Prayer": {
      pashto: "د لمانځه شرطونه",
      dari: "شرایط نماز",
    },
    "Pillars of Prayer": {
      pashto: "د لمانځه ارکان",
      dari: "ارکان نماز",
    },
    "Emphasized Sunnahs": {
      pashto: "ټینګار شوي او مستحب سنتونه",
      dari: "سنت‌های مؤکد و مستحب",
    },
    "Text of the Tashahhud": {
      pashto: "د تشهد متن",
      dari: "متن تشهد",
    },
    "Nullifiers of Prayer": {
      pashto: "د لمانځه ماتوونکي",
      dari: "باطل‌کننده‌های نماز",
    },
    "Times of the Five Daily Prayers": {
      pashto: "د پنځه وخته لمونځونو وختونه",
      dari: "اوقات نمازهای پنج‌گانه",
    },
    "Rak'ah Counts": {
      pashto: "د رکعتونو شمېر",
      dari: "تعداد رکعت‌ها",
    },
    "How to Pray — Step by Step": {
      pashto: "د لمانځه ګام په ګام طریقه",
      dari: "روش نماز گام‌به‌گام",
    },
    "Special Rulings": {
      pashto: "ځانګړي احکام",
      dari: "احکام ویژه",
    },
    "Common Mistakes": {
      pashto: "د لمانځه عامې تېروتنې",
      dari: "اشتباهات رایج در نماز",
    },
  },
  ghazawat: {
    "السرايا والبعوث قبل الهجرة": {
      english: "Expeditions Before the Hijrah",
      pashto: "له هجرت مخکې غزاوې او سریې",
      dari: "غزوات و سریه‌های پیش از هجرت",
    },
    "السرايا في آخر عهد النبي ﷺ": {
      english: "Expeditions in the Prophet's Final Years",
      pashto: "د رسول الله ﷺ د ژوند په وروستیو کې سریې",
      dari: "سریه‌ها در سال‌های پایانی زندگی پیامبر ﷺ",
    },
  },
};

export const getLocalizedInfoSectionTitle = (
  bookId,
  sectionTitle,
  languageField,
) => {
  if (typeof sectionTitle !== "string") {
    return getLocalizedInfoText(sectionTitle, languageField);
  }

  const arabicTitle = sectionTitle.match(/^[^(]+/)?.[0]?.trim();
  const englishTitle = sectionTitle.match(/\(([^()]*)\)\s*$/)?.[1]?.trim();
  const titleKey = englishTitle || sectionTitle;
  const localizedTitle = SECTION_TITLES[bookId]?.[titleKey]?.[languageField];

  if (localizedTitle) return localizedTitle;
  if (languageField === "arabic") return arabicTitle || sectionTitle;
  return englishTitle || sectionTitle;
};
