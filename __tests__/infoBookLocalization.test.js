const assert = require("node:assert/strict");
const {
  getInfoBookLanguageFromAppLanguage,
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

console.log("Kitab language selection tests passed");
