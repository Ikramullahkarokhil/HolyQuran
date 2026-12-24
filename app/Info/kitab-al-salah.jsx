import React from "react";
import salah from "../../assets/Info/kitab_al_salah.json";
import {
  InfoBookPage,
  InfoBookSection,
  InfoDataSection,
  InfoReferenceSection,
} from "../../components/InfoBookPage";

export default function KitabAlSalahPage() {
  return (
    <InfoBookPage title={salah.title} description={salah.description}>
      {({ theme, languageField, textAlign, writingDir }) => (
        <>
          <InfoDataSection
            title={salah.reading_guide.title}
            value={salah.reading_guide[languageField]}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
            selectedLanguageValue
          />
          <InfoDataSection
            title={salah.section_index_title}
            value={salah.section_index}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />

          {salah.main_sections.map((section, index) => (
            <InfoBookSection
              key={section.section || index}
              bookId="salah"
              section={section}
              index={index}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          ))}

          <InfoDataSection
            title="Madhhab Difference Guide"
            value={salah.madhhab_difference_guide}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title={salah.practical_checklist_title}
            value={salah.practical_checklist}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoReferenceSection
            title={salah.key_hadith_references_title}
            value={salah.key_hadith_references}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title={salah.sources_title}
            value={salah.sources}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Adhan Text"
            value={salah.adhan_text}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title={salah.editorial_corrections_title}
            value={salah.editorial_corrections}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title={salah.glossary_title}
            value={salah.glossary}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title={salah.review_title}
            value={salah.review}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title={salah.notes_title}
            value={salah.notes}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Edition Metadata"
            value={{
              schema_version: salah.schema_version,
              language_order: salah.language_order,
              content_status: salah.content_status,
            }}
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
