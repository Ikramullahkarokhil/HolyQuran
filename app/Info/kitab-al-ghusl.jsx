import React from "react";
import ghusl from "../../assets/Info/kitab_al_ghusl.json";
import {
  InfoBookPage,
  InfoBookSection,
  InfoDataSection,
  InfoReferenceSection,
} from "../../components/InfoBookPage";

export default function KitabAlGhuslPage() {
  return (
    <InfoBookPage title={ghusl.title} description={ghusl.description}>
      {({ theme, languageField, textAlign, writingDir }) => (
        <>
          <InfoDataSection
            title="Quick Reference"
            value={ghusl.quick_reference}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />

          {ghusl.main_sections.map((section, index) => (
            <InfoBookSection
              key={section.section || index}
              bookId="ghusl"
              section={section}
              index={index}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          ))}

          <InfoDataSection
            title="School Comparison"
            value={ghusl.school_comparison}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Frequently Asked Questions"
            value={ghusl.frequently_asked_questions}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Glossary"
            value={ghusl.glossary}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoReferenceSection
            title="Key Hadith References"
            value={ghusl.key_hadith_references}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Source Register"
            value={ghusl.source_register}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Editorial Corrections"
            value={ghusl.editorial_corrections}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Notes"
            value={ghusl.notes}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Edition Metadata"
            value={ghusl.metadata}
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
