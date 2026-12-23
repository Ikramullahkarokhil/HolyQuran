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
            title="Practical Checklist"
            value={salah.practical_checklist}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoReferenceSection
            title="Key Hadith References"
            value={salah.key_hadith_references}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Sources"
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
            title="Editorial Corrections"
            value={salah.editorial_corrections}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Glossary"
            value={salah.glossary}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Review"
            value={salah.review}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Notes"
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
