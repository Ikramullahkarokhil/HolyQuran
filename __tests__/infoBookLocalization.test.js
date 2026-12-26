const assert = require("node:assert/strict");
const ghazawat = require("../assets/Info/kitab_al_ghazawat.json");
const ramadan = require("../assets/Info/kitab_al_ramadan.json");
const {
  LANGUAGE_KEYS,
  getInfoBookLanguageFromAppLanguage,
  getKitabLocalizedField,
  getKitabLocalizedText,
  hasSelectedLanguageContent,
} = require("../components/infoBookLocalization");
const {
  getTextAlignment,
  getWritingDirection,
} = require("../components/utils/rtlUtils");

assert.equal(getInfoBookLanguageFromAppLanguage("pa"), "pashto");
assert.equal(getInfoBookLanguageFromAppLanguage("da"), "dari");
assert.equal(getInfoBookLanguageFromAppLanguage("ar"), "arabic");
assert.equal(getInfoBookLanguageFromAppLanguage("en"), "english");
assert.equal(getTextAlignment("pashto"), "right");
assert.equal(getWritingDirection("pashto"), "rtl");
assert.equal(getTextAlignment("english"), "left");
assert.equal(getWritingDirection("english"), "ltr");

const localizedPoint = {
  english: "English text",
  pashto: "پښتو متن",
};
assert.equal(getKitabLocalizedText(localizedPoint, "pashto"), "پښتو متن");
assert.equal(getKitabLocalizedText(localizedPoint, "dari"), "");
assert.equal(getKitabLocalizedText("English-only text", "pashto"), "");
assert.equal(getKitabLocalizedText("English-only text", "english"), "English-only text");
assert.equal(getKitabLocalizedText("قال تعالى", "english"), "");
assert.equal(getKitabLocalizedText("قال تعالى", "arabic"), "قال تعالى");

const firstCampaign = ghazawat.main_ghazawat[0];
assert.equal(
  getKitabLocalizedField(firstCampaign, "details", "pashto"),
  firstCampaign.details_translations.pashto,
);
assert.equal(
  getKitabLocalizedField(firstCampaign, "details", "english"),
  firstCampaign.details_translations.english,
);
assert.equal(getKitabLocalizedField(firstCampaign, "details", "dari").length > 0, true);
assert.equal(
  getKitabLocalizedField(
    { year: "English-only year", year_translations: { english: "English-only year" } },
    "year",
    "pashto",
  ),
  "",
);

assert.equal(
  hasSelectedLanguageContent(
    { note_english: "English note", note_pashto: "پښتو یادونه" },
    "pashto",
  ),
  true,
);
assert.equal(
  hasSelectedLanguageContent(
    { note_english: "English note" },
    "pashto",
  ),
  false,
);
assert.equal(
  hasSelectedLanguageContent({ english: "English", pashto: "پښتو" }, "dari"),
  false,
);
assert.equal(
  hasSelectedLanguageContent({ arabic_lines: ["اللَّهُ أَكْبَرُ"] }, "arabic"),
  true,
);

assert.deepEqual(ramadan.languages, ["arabic", "english", "pashto", "dari"]);
assert.equal(ramadan.chapters.length > 0, true);

function assertCompleteTranslations(value, path = "kitab_al_ramadan") {
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      assertCompleteTranslations(item, `${path}[${index}]`),
    );
    return;
  }
  if (!value || typeof value !== "object") return;

  const hasLanguageField = LANGUAGE_KEYS.some((key) => key in value);
  if (hasLanguageField) {
    for (const language of LANGUAGE_KEYS) {
      assert.equal(
        typeof value[language] === "string" && value[language].trim().length > 0,
        true,
        `Missing ${language} translation at ${path}`,
      );
    }
  }

  Object.entries(value).forEach(([key, item]) =>
    assertCompleteTranslations(item, `${path}.${key}`),
  );
}

assertCompleteTranslations(ramadan);

console.log("Kitab language selection tests passed");
