import React from "react";
import wudu from "../../assets/Info/kitab_al_wudu.json";
import {
  InfoBookPage,
  InfoBookSection,
  InfoDataSection,
  InfoReferenceSection,
} from "../../components/InfoBookPage";

export default function KitabAlWuduPage() {
  return (
    <InfoBookPage title={wudu.title} description={wudu.description}>
      {({ theme, languageField, textAlign, writingDir }) => (
        <>
          <InfoDataSection
            title="Edition"
            value={wudu.edition}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Quick Reference"
            value={wudu.quick_reference}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />

          {wudu.main_sections.map((section, index) => (
            <InfoBookSection
              key={section.id || section.section || index}
              bookId="wudu"
              section={section}
              index={index}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          ))}

          <InfoDataSection
            title="School Differences"
            value={wudu.school_differences}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoReferenceSection
            title="Key Hadith References"
            value={wudu.key_hadith_references}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Source Register"
            value={wudu.source_register}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Glossary"
            value={wudu.glossary}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Notes"
            value={wudu.notes}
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
