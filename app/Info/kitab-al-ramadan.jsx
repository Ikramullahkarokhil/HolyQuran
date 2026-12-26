import React from "react";
import ramadan from "../../assets/Info/kitab_al_ramadan.json";
import {
  InfoBookPage,
  InfoDataSection,
} from "../../components/InfoBookPage";

export default function KitabAlRamadanPage() {
  return (
    <InfoBookPage title={ramadan.title} description={ramadan.description}>
      {({ theme, languageField, textAlign, writingDir }) => (
        <>
          <InfoDataSection
            title={ramadan.subtitle}
            value={ramadan.scope_and_method}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />

          {ramadan.chapters.map((chapter) => (
            <InfoDataSection
              key={chapter.id}
              title={chapter.title}
              value={chapter.topics}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          ))}

          <InfoDataSection
            title="Practical Checklist"
            value={ramadan.daily_checklist}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Common Mistakes"
            value={ramadan.common_mistakes}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Qur’an Reference Index"
            value={ramadan.quran_index}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
            selectedLanguageValue
          />
          <InfoDataSection
            title="Key Hadith References"
            value={ramadan.hadith_index}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
            selectedLanguageValue
          />
          <InfoDataSection
            title="Glossary"
            value={ramadan.glossary}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Source Methodology"
            value={ramadan.source_methodology}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Sources"
            value={ramadan.sources}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
            selectedLanguageValue
          />
          <InfoDataSection
            title="Important Limit"
            value={ramadan.disclaimer}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Revision Metadata"
            value={ramadan.revision_metadata}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        </>
      )}
    </InfoBookPage>
  );
}
