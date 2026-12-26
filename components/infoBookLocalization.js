const LANGUAGE_KEYS = ["arabic", "english", "pashto", "dari"];
const INFO_BOOK_LANGUAGES = LANGUAGE_KEYS;

const getInfoBookLanguageFromAppLanguage = (language) => {
  if (language === "pa" || language === "pashto") return "pashto";
  if (language === "da" || language === "dari") return "dari";
  if (language === "ar" || language === "arabic") return "arabic";
  return "english";
};

const getKitabLocalizedText = (value, languageField) => {
  if (typeof value === "string") {
    const arabicOnlyText =
      /[\u0600-\u06ff]/u.test(value) && !/[a-z]/iu.test(value);
    if (languageField === "english") return arabicOnlyText ? "" : value;
    if (
      languageField === "arabic" &&
      arabicOnlyText
    ) {
      return value;
    }
    return "";
  }
  if (!value || typeof value !== "object") return "";
  const localized = value[languageField];
  return typeof localized === "string" || Array.isArray(localized)
    ? localized
    : "";
};

const getKitabLocalizedField = (record, field, languageField) => {
  const translations = record?.[`${field}_translations`];
  if (translations && typeof translations === "object") {
    return getKitabLocalizedText(translations, languageField);
  }
  return getKitabLocalizedText(record?.[field], languageField);
};

const hasLocalizedValue = (value) => {
  if (typeof value === "string") return Boolean(value);
  if (typeof value === "number" || typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.some(hasLocalizedValue);
  if (!value || typeof value !== "object") return false;
  return Object.values(value).some(hasLocalizedValue);
};

const hasSelectedLanguageContent = (value, languageField) => {
  if (typeof value === "number" || typeof value === "boolean") return true;
  if (typeof value === "string") {
    return Boolean(getKitabLocalizedText(value, languageField));
  }
  if (Array.isArray(value)) {
    return value.some((item) =>
      hasSelectedLanguageContent(item, languageField),
    );
  }
  if (!value || typeof value !== "object") return false;

  if (LANGUAGE_KEYS.some((key) => key in value)) {
    const localized = getKitabLocalizedText(value, languageField);
    if (hasLocalizedValue(localized)) return true;
  }

  return Object.entries(value).some(([key, item]) => {
    const explicitLanguage =
      key.match(/_(english|pashto|dari|arabic)$/)?.[1] ||
      (key === "arabic_lines" ? "arabic" : null);
    if (explicitLanguage) {
      return (
        explicitLanguage === languageField &&
        (Array.isArray(item) ? item.length > 0 : Boolean(item))
      );
    }
    return (
      !LANGUAGE_KEYS.includes(key) &&
      key !== "id" &&
      hasSelectedLanguageContent(item, languageField)
    );
  });
};

module.exports = {
  INFO_BOOK_LANGUAGES,
  LANGUAGE_KEYS,
  getInfoBookLanguageFromAppLanguage,
  getKitabLocalizedField,
  getKitabLocalizedText,
  hasSelectedLanguageContent,
};
