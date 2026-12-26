import wudu from "../assets/Info/kitab_al_wudu.json";
import ghusl from "../assets/Info/kitab_al_ghusl.json";
import salah from "../assets/Info/kitab_al_salah.json";
import ghazawat from "../assets/Info/kitab_al_ghazawat.json";
import ramadan from "../assets/Info/kitab_al_ramadan.json";
import seerat from "../assets/Info/seerat_un_nabi.json";

export const INFO_BOOKS = [
  {
    id: "wudu",
    route: "/Info/kitab-al-wudu",
    category: "study",
    toolTitle: {
      english: "Wudu",
      pashto: "اودس",
      dari: "وضو",
      arabic: "الوضوء",
    },
    toolDescription: {
      english: "Ablution guide",
      pashto: "د اوداسه لارښود",
      dari: "راهنمای وضو",
      arabic: "دليل الوضوء",
    },
    icon: "water-outline",
    accent: "#16856f",
    accentBackground: "rgba(22, 133, 111, 0.12)",
    data: wudu,
  },
  {
    id: "ghusl",
    route: "/Info/kitab-al-ghusl",
    category: "study",
    toolTitle: {
      english: "Ghusl",
      pashto: "غسل",
      dari: "غسل",
      arabic: "الغسل",
    },
    toolDescription: {
      english: "Ritual bathing guide",
      pashto: "د غسل لارښود",
      dari: "راهنمای غسل",
      arabic: "دليل الغسل",
    },
    icon: "water-sync",
    accent: "#2878b8",
    accentBackground: "rgba(40, 120, 184, 0.12)",
    data: ghusl,
  },
  {
    id: "salah",
    route: "/Info/kitab-al-salah",
    category: "study",
    toolTitle: {
      english: "Salah",
      pashto: "لمونځ",
      dari: "نماز",
      arabic: "الصلاة",
    },
    toolDescription: {
      english: "Daily prayer guide",
      pashto: "د لمانځه لارښود",
      dari: "راهنمای نماز",
      arabic: "دليل الصلاة",
    },
    icon: "mosque",
    accent: "#a16b20",
    accentBackground: "rgba(161, 107, 32, 0.12)",
    data: salah,
  },
  {
    id: "ghazawat",
    route: "/Info/kitab-al-ghazawat",
    category: "study",
    toolTitle: {
      english: "Ghazawat",
      pashto: "غزاوې",
      dari: "غزوات",
      arabic: "الغزوات",
    },
    toolDescription: {
      english: "Prophetic campaign history",
      pashto: "د نبوي غزاوو تاریخ",
      dari: "تاریخ غزوات پیامبر",
      arabic: "تاريخ الغزوات النبوية",
    },
    icon: "book-open-page-variant",
    accent: "#7651a8",
    accentBackground: "rgba(118, 81, 168, 0.12)",
    data: ghazawat,
  },
  {
    id: "ramadan",
    route: "/Info/kitab-al-ramadan",
    category: "study",
    toolTitle: {
      english: "Ramadan",
      pashto: "رمضان",
      dari: "رمضان",
      arabic: "رمضان",
    },
    toolDescription: {
      english: "Ramadan worship and guidance",
      pashto: "د رمضان عبادت او لارښوونې",
      dari: "عبادت و راهنمایی رمضان",
      arabic: "عبادات رمضان وإرشاداته",
    },
    icon: "moon-waning-crescent",
    accent: "#14785f",
    accentBackground: "rgba(20, 120, 95, 0.12)",
    data: ramadan,
  },
  {
    id: "seerat",
    route: "/Info/seerat-un-nabi",
    category: "study",
    toolTitle: {
      english: "Seerat-un-Nabi",
      pashto: "نبوي سیرت",
      dari: "سیرهٔ نبوی",
      arabic: "السيرة النبوية",
    },
    toolDescription: {
      english: "A source-aware biography",
      pashto: "د نبوي سیرت لارښود",
      dari: "زندگی‌نامهٔ مستند پیامبر",
      arabic: "سيرة موثقة للنبي ﷺ",
    },
    icon: "book-open-page-variant",
    accent: "#8b5e3c",
    accentBackground: "rgba(139, 94, 60, 0.12)",
    data: seerat,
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

const REFERENCE_TRANSLATIONS = {
  arabic: [
    ["Ibn Ishaq as preserved by Ibn Hisham; Qur'an 3:172-175 is related to the aftermath of Uhud but is not a full campaign narrative.", "ابن إسحاق كما حفظه ابن هشام؛ آيات القرآن 3:172-175 تتصل بآثار أُحد، لكنها ليست سرداً كاملاً للغزوة."],
    [" (use with scholarly caution on chains)", " (مع التنبيه إلى نقد الأسانيد)"],
    [" (earliest source)", " (أقدم مصدر)"],
    [" - al-Sirah", " — السيرة"],
    [" (the banner at Khaybar)", " (الراية في خيبر)"],
    [" (land cultivation after Khaybar)", " (مزارعة أرض خيبر)"],
    [" (Mu'tah commanders)", " (قادة مؤتة)"],
    [" — prayer times", " — أوقات الصلاة"],
    ["as preserved by", "كما حفظه"],
    ["separate Uraynah report", "رواية عرينة منفصلة"],
    ["Dhu Qarad", "ذي قرد"],
    ["Uraynah", "عرينة"],
    ["al-Nabawiyyah", "النبوية"],
    ["al-Tabaqat al-Kubra", "الطبقات الكبرى"],
    ["commentary on", "شرح"],
    ["vol.", "ج"],
    [" (wudu, janabah, and tayammum)", " (الوضوء والجنابة والتيمم)"],
    [" (menstruation)", " (الحيض)"],
    [" — 'A'ishah's description of ghusl from janabah", " — وصف عائشة للغسل من الجنابة"],
    [" — intercourse makes ghusl obligatory", " — وجوب الغسل بالجماع"],
    [" — ghusl after a wet dream when discharge is found", " — الغسل عند رؤية الماء بعد الاحتلام"],
    [" — the early 'water is from water' ruling and its abrogation", " — حكم «الماء من الماء» السابق ونسخه"],
    [" — washing the deceased", " — غسل الميت"],
    [" — menstruation and making up fasts", " — الحيض وقضاء الصيام"],
    [" — distinction between menstruation and istihadah", " — الفرق بين الحيض والاستحاضة"],
    [" (prayer times)", " (أوقات الصلاة)"],
    [" (purification)", " (الطهارة)"],
    [" (qiblah)", " (القبلة)"],
    [" (travel prayer and prayer times)", " (صلاة السفر وأوقات الصلاة)"],
    [" — prayer taught step by step and tranquility", " — صفة الصلاة والطمأنينة"],
    [" — report on al-Fatihah", " — حديث الفاتحة"],
    [" — saying Ameen with the imam", " — قول آمين مع الإمام"],
    [" — times of the five prayers", " — أوقات الصلوات الخمس"],
    [" — wudu description", " — صفة الوضوء"],
    [" — narrated description of wudu", " — وصف الوضوء في الحديث"],
    [" — tayammum, one strike and wiping face and hands", " — التيمم بضربة ومسح الوجه واليدين"],
    [" — report on wudu after camel meat; juristic application differs", " — حديث الوضوء بعد لحم الإبل، وتطبيقه الفقهي مختلف فيه"],
    [" — testimony after wudu", " — الشهادة بعد الوضوء"],
    [" — time limit for wiping over khuffs", " — مدة المسح على الخفين"],
    [" — prayer according to one's ability during illness", " — الصلاة بحسب الاستطاعة عند المرض"],
    [" — making up a prayer missed through sleep or forgetfulness", " — قضاء الصلاة الفائتة بالنوم أو النسيان"],
    ["Qur'an", "القرآن الكريم"],
    ["Sahih al-Bukhari", "صحيح البخاري"],
    ["Sahih Muslim", "صحيح مسلم"],
    ["Bukhari", "البخاري"],
    ["Muslim", "مسلم"],
    ["Abu Dawud", "أبو داود"],
    ["Ibn Hisham", "ابن هشام"],
    ["Ibn Ishaq", "ابن إسحاق"],
    ["Ibn Sa'd", "ابن سعد"],
    ["Ibn Kathir", "ابن كثير"],
    ["al-Waqidi", "الواقدي"],
    ["Waqidi", "الواقدي"],
    ["al-Suhayli", "السهيلي"],
    ["al-Rawd al-Anf", "الروض الأنف"],
    ["Confederates", "الأحزاب"],
    ["Hudaybiyyah", "الحديبية"],
    ["Hunayn", "حنين"],
    ["Tabuk", "تبوك"],
    ["Badr", "بدر"],
    ["Uhud", "أُحد"],
    ["Tarikh al-Tabari", "تاريخ الطبري"],
    ["Kitab al-Maghazi", "كتاب المغازي"],
    ["Kitab al-Salah", "كتاب الصلاة"],
    ["Kitab al-Jihad wa al-Siyar", "كتاب الجهاد والسير"],
    ["Kitab Salat al-Musafirin", "كتاب صلاة المسافرين"],
    ["al-Bidayah wa al-Nihayah", "البداية والنهاية"],
    ["al-Bidayah", "البداية"],
    ["al-Sirah al-Nabawiyyah", "السيرة النبوية"],
    ["al-Sirah", "السيرة"],
    ["Hadith numbering varies among editions; consult the linked text and a qualified scholar for school-specific rulings.", "قد يختلف ترقيم الحديث بين الطبعات؛ يُرجع إلى النص المرتبط وإلى عالم مؤهل في الأحكام الخاصة بالمذهب."],
    ["Hadith numbering varies among editions; rulings on disputed details should be checked against a recognized school.", "قد يختلف ترقيم الحديث بين الطبعات؛ تُراجع الأحكام المختلف فيها وفق مذهب معتبر."],
    ["Hadith numbering can differ between editions; follow the linked text and consult a qualified scholar for a ruling in a particular circumstance.", "قد يختلف ترقيم الحديث بين الطبعات؛ يُرجع إلى النص المرتبط ويُستشار عالم مؤهل في الحالة الخاصة."],
    [" (chronology and figures vary)", ""],
    [" and ", " و "],
    [" (date disputed)", ""],
    [" (chronology varies)", ""],
    [" (chronology and figures vary)", ""],
  ],
  pashto: [
    ["Ibn Ishaq as preserved by Ibn Hisham; Qur'an 3:172-175 is related to the aftermath of Uhud but is not a full campaign narrative.", "ابن اسحاق لکه څنګه چې ابن هشام روایت کړی؛ د قرآن ۳:۱۷۲-۱۷۵ آیتونه د احد له پېښې وروسته حالت ته اشاره کوي، خو د غزا بشپړ روایت نه دی."],
    [" (use with scholarly caution on chains)", " (د اسنادو په اړه د علماوو د نقد په پام کې نیولو سره)"],
    [" (earliest source)", " (تر ټولو پخوانۍ سرچینه)"],
    [" - al-Sirah", " — سیرت"],
    [" (the banner at Khaybar)", " (د خیبر بېرغ)"],
    [" (land cultivation after Khaybar)", " (د خیبر د ځمکې کرنه)"],
    [" (Mu'tah commanders)", " (د مؤتې قوماندانان)"],
    [" — prayer times", " — د لمانځه وختونه"],
    ["as preserved by", "د ابن هشام په روایت کې"],
    ["separate Uraynah report", "د عرینې جلا روایت"],
    ["Dhu Qarad", "ذو قرد"],
    ["Uraynah", "عرینه"],
    ["al-Nabawiyyah", "نبوي"],
    ["al-Tabaqat al-Kubra", "الطبقات الکبرى"],
    ["commentary on", "شرح"],
    ["vol.", "ټوک"],
    [" (wudu, janabah, and tayammum)", " (اودس، جنابت او تیمم)"],
    [" (menstruation)", " (حیض)"],
    [" — 'A'ishah's description of ghusl from janabah", " — د عایشې رضی الله عنها د جنابت د غسل بیان"],
    [" — intercourse makes ghusl obligatory", " — د جماع له امله د غسل وجوب"],
    [" — ghusl after a wet dream when discharge is found", " — له احتلام وروسته د مایع په لیدلو غسل"],
    [" — the early 'water is from water' ruling and its abrogation", " — د «اوبه له اوبو دي» پخوانی حکم او نسخ"],
    [" — washing the deceased", " — د مړي غسل"],
    [" — menstruation and making up fasts", " — حیض او د روژو قضا"],
    [" — distinction between menstruation and istihadah", " — د حیض او استحاضې توپیر"],
    [" (prayer times)", " (د لمانځه وختونه)"],
    [" (purification)", " (طهارت)"],
    [" (qiblah)", " (قبله)"],
    [" (travel prayer and prayer times)", " (د سفر لمونځ او د لمانځه وختونه)"],
    [" — prayer taught step by step and tranquility", " — د لمانځه طریقه او اطمینان"],
    [" — report on al-Fatihah", " — د فاتحې حدیث"],
    [" — saying Ameen with the imam", " — له امام سره آمین ویل"],
    [" — times of the five prayers", " — د پنځه وخته لمونځونو وختونه"],
    [" — wudu description", " — د اوداسه طریقه"],
    [" — narrated description of wudu", " — د اوداسه روایت شوې طریقه"],
    [" — tayammum, one strike and wiping face and hands", " — تیمم، یوه ګوزاره او پر مخ او لاسونو مسح"],
    [" — report on wudu after camel meat; juristic application differs", " — د اوښ د غوښې وروسته د اوداسه روایت؛ فقهي حکم یې اختلافي دی"],
    [" — testimony after wudu", " — له اوداسه وروسته شهادت"],
    [" — time limit for wiping over khuffs", " — پر خفونو د مسح وخت"],
    [" — prayer according to one's ability during illness", " — د ناروغ لمونځ د توان له مخې"],
    [" — making up a prayer missed through sleep or forgetfulness", " — د خوب یا هېرېدو له امله د پاتې شوي لمانځه قضا"],
    ["Qur'an", "قرآن کریم"],
    ["Sahih al-Bukhari", "صحیح بخاري"],
    ["Sahih Muslim", "صحیح مسلم"],
    ["Bukhari", "بخاري"],
    ["Muslim", "مسلم"],
    ["Abu Dawud", "ابو داود"],
    ["Ibn Hisham", "ابن هشام"],
    ["Ibn Ishaq", "ابن اسحاق"],
    ["Ibn Sa'd", "ابن سعد"],
    ["Ibn Kathir", "ابن کثیر"],
    ["al-Waqidi", "واقدي"],
    ["Waqidi", "واقدي"],
    ["al-Suhayli", "سهیلي"],
    ["al-Rawd al-Anf", "الروض الأنف"],
    ["Confederates", "احزاب"],
    ["Hudaybiyyah", "حدیبیه"],
    ["Hunayn", "حنین"],
    ["Tabuk", "تبوک"],
    ["Badr", "بدر"],
    ["Uhud", "احد"],
    ["Tarikh al-Tabari", "تاریخ طبري"],
    ["Kitab al-Maghazi", "کتاب المغازي"],
    ["Kitab al-Salah", "کتاب الصلاة"],
    ["Kitab al-Jihad wa al-Siyar", "کتاب الجهاد والسیر"],
    ["Kitab Salat al-Musafirin", "کتاب صلاة المسافرین"],
    ["al-Bidayah wa al-Nihayah", "البدایة والنهایة"],
    ["al-Bidayah", "البدایة"],
    ["al-Sirah al-Nabawiyyah", "السيرة النبوية"],
    ["al-Sirah", "سیرت"],
    ["Hadith numbering varies among editions; consult the linked text and a qualified scholar for school-specific rulings.", "د حدیث شمېر د نسخو ترمنځ توپیر کولی شي؛ له تړلي متن او د خپل فقهي مذهب له باوري عالم سره مشوره وکړئ."],
    ["Hadith numbering varies among editions; rulings on disputed details should be checked against a recognized school.", "د حدیث شمېر په بېلابېلو نسخو کې توپیر لري؛ اختلافي حکمونه د یوه معتبر فقهي مذهب له مخې وڅېړئ."],
    ["Hadith numbering can differ between editions; follow the linked text and consult a qualified scholar for a ruling in a particular circumstance.", "د حدیث شمېر د نسخو ترمنځ توپیر کولی شي؛ تړلی متن وګورئ او د ځانګړي حالت لپاره له باوري عالم سره مشوره وکړئ."],
    [" (chronology and figures vary)", ""],
    [" and ", " او "],
    [" (date disputed)", ""],
    [" (chronology varies)", ""],
    [" (chronology and figures vary)", ""],
  ],
  dari: [
    ["Ibn Ishaq as preserved by Ibn Hisham; Qur'an 3:172-175 is related to the aftermath of Uhud but is not a full campaign narrative.", "ابن اسحاق به روایت ابن هشام؛ آیات قرآن ۳:۱۷۲-۱۷۵ به پیامدهای اُحد مربوط است، اما روایت کامل آن غزوه نیست."],
    [" (use with scholarly caution on chains)", " (با توجه به نقد علمی اسناد)"],
    [" (earliest source)", " (کهن‌ترین منبع)"],
    [" - al-Sirah", " — سیره"],
    [" (the banner at Khaybar)", " (پرچم خیبر)"],
    [" (land cultivation after Khaybar)", " (کشت زمین خیبر)"],
    [" (Mu'tah commanders)", " (فرماندهان مؤته)"],
    [" — prayer times", " — اوقات نماز"],
    ["as preserved by", "به روایت"],
    ["separate Uraynah report", "روایت جداگانهٔ عرینه"],
    ["Dhu Qarad", "ذوالقرد"],
    ["Uraynah", "عرینه"],
    ["al-Nabawiyyah", "نبوی"],
    ["al-Tabaqat al-Kubra", "الطبقات الکبری"],
    ["commentary on", "شرح"],
    ["vol.", "جلد"],
    [" (wudu, janabah, and tayammum)", " (وضو، جنابت و تیمم)"],
    [" (menstruation)", " (حیض)"],
    [" — 'A'ishah's description of ghusl from janabah", " — شرح غسل جنابت از عایشه رضی‌الله‌عنها"],
    [" — intercourse makes ghusl obligatory", " — وجوب غسل به‌سبب آمیزش"],
    [" — ghusl after a wet dream when discharge is found", " — غسل پس از احتلام در صورت مشاهدهٔ ترشح"],
    [" — the early 'water is from water' ruling and its abrogation", " — حکم پیشین «آب از آب است» و نسخ آن"],
    [" — washing the deceased", " — غسل میت"],
    [" — menstruation and making up fasts", " — حیض و قضای روزه‌ها"],
    [" — distinction between menstruation and istihadah", " — تفاوت حیض و استحاضه"],
    [" (prayer times)", " (اوقات نماز)"],
    [" (purification)", " (طهارت)"],
    [" (qiblah)", " (قبله)"],
    [" (travel prayer and prayer times)", " (نماز سفر و اوقات نماز)"],
    [" — prayer taught step by step and tranquility", " — آموزش گام‌به‌گام نماز و آرامش در آن"],
    [" — report on al-Fatihah", " — روایت دربارهٔ فاتحه"],
    [" — saying Ameen with the imam", " — گفتن آمین همراه امام"],
    [" — times of the five prayers", " — اوقات نمازهای پنج‌گانه"],
    [" — wudu description", " — شرح وضو"],
    [" — narrated description of wudu", " — شرح وضو در روایت"],
    [" — tayammum, one strike and wiping face and hands", " — تیمم با یک ضربت و مسح چهره و دست‌ها"],
    [" — report on wudu after camel meat; juristic application differs", " — روایت وضو پس از گوشت شتر؛ حکم فقهی آن اختلافی است"],
    [" — testimony after wudu", " — شهادت پس از وضو"],
    [" — time limit for wiping over khuffs", " — مدت مسح بر خف‌ها"],
    [" — prayer according to one's ability during illness", " — نماز بیمار به اندازهٔ توان او"],
    [" — making up a prayer missed through sleep or forgetfulness", " — قضای نماز فوت‌شده به‌سبب خواب یا فراموشی"],
    ["Qur'an", "قرآن کریم"],
    ["Sahih al-Bukhari", "صحیح بخاری"],
    ["Sahih Muslim", "صحیح مسلم"],
    ["Bukhari", "بخاری"],
    ["Muslim", "مسلم"],
    ["Abu Dawud", "ابوداوود"],
    ["Ibn Hisham", "ابن هشام"],
    ["Ibn Ishaq", "ابن اسحاق"],
    ["Ibn Sa'd", "ابن سعد"],
    ["Ibn Kathir", "ابن کثیر"],
    ["al-Waqidi", "واقدی"],
    ["Waqidi", "واقدی"],
    ["al-Suhayli", "سهیلی"],
    ["al-Rawd al-Anf", "الروض الأنف"],
    ["Confederates", "احزاب"],
    ["Hudaybiyyah", "حدیبیه"],
    ["Hunayn", "حنین"],
    ["Tabuk", "تبوک"],
    ["Badr", "بدر"],
    ["Uhud", "احد"],
    ["Tarikh al-Tabari", "تاریخ طبری"],
    ["Kitab al-Maghazi", "کتاب المغازی"],
    ["Kitab al-Salah", "کتاب الصلاة"],
    ["Kitab al-Jihad wa al-Siyar", "کتاب الجهاد و السیر"],
    ["Kitab Salat al-Musafirin", "کتاب صلاة المسافرین"],
    ["al-Bidayah wa al-Nihayah", "البدایة و النهایة"],
    ["al-Bidayah", "البدایة"],
    ["al-Sirah al-Nabawiyyah", "السیره النبویه"],
    ["al-Sirah", "سیره"],
    ["Hadith numbering varies among editions; consult the linked text and a qualified scholar for school-specific rulings.", "شماره‌گذاری حدیث در نسخه‌ها متفاوت است؛ متن پیوندشده را ببینید و برای احکام مذهب خود با عالم واجد صلاحیت مشورت کنید."],
    ["Hadith numbering varies among editions; rulings on disputed details should be checked against a recognized school.", "شماره‌گذاری حدیث در نسخه‌ها متفاوت است؛ احکام اختلافی را بر اساس یک مذهب معتبر بررسی کنید."],
    ["Hadith numbering can differ between editions; follow the linked text and consult a qualified scholar for a ruling in a particular circumstance.", "شماره‌گذاری حدیث در نسخه‌ها متفاوت است؛ متن پیوندشده را دنبال کنید و برای وضعیت خاص با عالم واجد صلاحیت مشورت کنید."],
    [" (chronology and figures vary)", ""],
    [" and ", " و "],
    [" (date disputed)", ""],
    [" (chronology varies)", ""],
    [" (chronology and figures vary)", ""],
  ],
};

export const getLocalizedInfoReference = (value, languageField = "english") => {
  const text = getLocalizedInfoText(value, languageField);
  const translations = REFERENCE_TRANSLATIONS[languageField];
  if (!translations) return text;
  return translations.reduce(
    (localized, [source, target]) => localized.replaceAll(source, target),
    text,
  );
};

const SECTION_TITLES = {
  wudu: {
    "Common Practical Questions": {
      pashto: "عامې عملي پوښتنې",
      dari: "پرسش‌های عملی رایج",
    },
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
    "Common Practical Questions": {
      pashto: "عامې عملي پوښتنې",
      dari: "پرسش‌های عملی رایج",
    },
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
    "Early Madinan sariyyas": {
      english: "Early Madinan sariyyas",
      pashto: "له هجرت وروسته سریې",
      dari: "سریه‌های آغازین پس از هجرت",
    },
    "The final expedition ordered by the Prophet ﷺ": {
      english: "The final expedition ordered by the Prophet ﷺ",
      pashto: "د رسول الله ﷺ وروستی استول شوی لښکر",
      dari: "آخرین لشکری که پیامبر ﷺ اعزام کرد",
    },
    "الحملات المبكرة في المدينة بعد الهجرة": {
      english: "Early Madinan expeditions",
      pashto: "له هجرت وروسته د مدینې لومړنۍ لښکرکښۍ",
      dari: "لشکرکشی‌های آغازین مدینه پس از هجرت",
    },
    "أحداث أواخر العهد النبوي وما بعده": {
      english: "Events at the end of the Prophetic era and afterward",
      pashto: "د نبوي دورې په پای او له هغې وروسته پېښې",
      dari: "رویدادهای پایان دورهٔ نبوی و پس از آن",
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

  const [arabicPart, englishPart] = sectionTitle.split(/\s\/\s/, 2);
  const arabicTitle = (arabicPart || sectionTitle)
    .match(/^[^(]+/)?.[0]
    ?.trim();
  const englishTitle =
    englishPart
      ?.match(/^([^()]+)/)?.[1]
      ?.trim() || sectionTitle.match(/\(([^()]*)\)\s*$/)?.[1]?.trim();
  const titleKey = englishTitle || sectionTitle;
  const localizedTitle = SECTION_TITLES[bookId]?.[titleKey]?.[languageField];

  if (localizedTitle) return localizedTitle;
  if (languageField === "arabic") return arabicTitle || sectionTitle;
  if (languageField === "english") return englishTitle || sectionTitle;
  return "";
};
