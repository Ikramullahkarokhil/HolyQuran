import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import ghazawat from "../../assets/Info/kitab_al_ghazawat.json";
import {
  InfoBookPage,
  InfoDataSection,
  InfoReferenceSection,
  InfoStructuredData,
} from "../../components/InfoBookPage";
import { getKitabLocalizedText } from "../../components/infoBookLocalization";
import { getLocalizedInfoSectionTitle } from "../../components/infoBooks";

const PLACE_IMAGES = {
  "gh-05": require("../../assets/Info/ghaza-images/badr.jpg"),
  "gh-10": require("../../assets/Info/ghaza-images/uhud.jpg"),
  "gh-16": require("../../assets/Info/ghaza-images/trench-madinah.jpg"),
};

const EXTRA_GHAZAWAT_FIELDS = [
  ["major_sariyyas", "Major Sariyyas"],
  ["other_major_events", "Other Major Events"],
  ["counting_methodology", "Counting Methodology"],
  ["glossary", "Glossary"],
  ["quran_reference_index", "Qur'an Reference Index"],
  ["key_hadith_reference_index", "Key Hadith Reference Index"],
  ["source_methodology", "Source Methodology"],
  ["contextual_milestones", "Contextual Milestones"],
  ["reading_guide", "Reading Guide"],
  ["catalogue_scope", "Catalogue Scope"],
];
const MAJOR_GHAZAWAT_TITLES = {
  english: "Major Ghazawat",
  pashto: "لویې غزاوې",
  dari: "غزوات بزرگ",
  arabic: "أبرز الغزوات",
};

const CampaignCard = React.memo(function CampaignCard({
  event,
  languageField,
  theme,
  textAlign,
  writingDir,
}) {
  const title = getKitabLocalizedText(event.name, languageField);
  const localizedYear = getKitabLocalizedText(event.year, languageField);
  const localizedDetails = getKitabLocalizedText(event.details, languageField);
  const extraFields = Object.fromEntries(
    Object.entries(event).filter(
      ([key]) => !["id", "name", "year", "details"].includes(key),
    ),
  );

  return (
    <View
      style={[
        styles.campaign,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      {PLACE_IMAGES[event.id] ? (
        <Image
          source={PLACE_IMAGES[event.id]}
          accessibilityLabel={title}
          resizeMode="cover"
          style={styles.campaignImage}
        />
      ) : null}
      <Text
        style={[
          styles.campaignTitle,
          {
            color: theme.colors.onSurface,
            textAlign,
            writingDirection: writingDir,
          },
        ]}
      >
        {title}
      </Text>
      {localizedYear ? (
        <Text style={[styles.campaignYear, { color: theme.colors.primary }]}>
          {localizedYear}
        </Text>
      ) : null}
      {localizedDetails ? (
        <Text
          style={[
            styles.campaignDetails,
            {
              color: theme.colors.onSurfaceVariant,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {localizedDetails}
        </Text>
      ) : null}
      <InfoStructuredData
        value={extraFields}
        languageField={languageField}
        theme={theme}
        textAlign={textAlign}
        writingDir={writingDir}
      />
    </View>
  );
});

export default function KitabAlGhazawatPage() {
  return (
    <InfoBookPage title={ghazawat.title} description={ghazawat.description}>
      {({ theme, languageField, textAlign, writingDir }) => (
        <>
          <InfoDataSection
            title="Periodization"
            value={ghazawat.periodization}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />

          {[
            ghazawat.early_madinah_expeditions,
            ghazawat.final_prophetic_expedition,
          ]
            .filter(Boolean)
            .map((group, groupIndex) => (
              <React.Fragment key={`history-${groupIndex}`}>
                <Text
                  style={[
                    styles.groupTitle,
                    {
                      color: theme.colors.onSurface,
                      textAlign,
                      writingDirection: writingDir,
                    },
                  ]}
                >
                  {getLocalizedInfoSectionTitle(
                    "ghazawat",
                    group.section,
                    languageField,
                  )}
                </Text>
                {group.points?.map((event, index) => (
                  <CampaignCard
                    key={event.id || `${groupIndex}-${index}`}
                    event={event}
                    languageField={languageField}
                    theme={theme}
                    textAlign={textAlign}
                    writingDir={writingDir}
                  />
                ))}
              </React.Fragment>
            ))}

          <Text
            style={[
              styles.groupTitle,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {MAJOR_GHAZAWAT_TITLES[languageField] || ""}
          </Text>
          {ghazawat.main_ghazawat.map((event) => (
            <CampaignCard
              key={event.id}
              event={event}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          ))}

          <InfoDataSection
            title="Thematic Lessons"
            value={ghazawat.thematic_lessons}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoReferenceSection
            title="Key References"
            value={ghazawat.key_references}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
          <InfoDataSection
            title="Notes"
            value={ghazawat.notes}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />

          {EXTRA_GHAZAWAT_FIELDS.map(([field, label]) => (
            <InfoDataSection
              key={field}
              title={label}
              value={ghazawat[field]}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
            />
          ))}
        </>
      )}
    </InfoBookPage>
  );
}

const styles = StyleSheet.create({
  groupTitle: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
    marginTop: 10,
    marginBottom: 14,
  },
  campaign: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 9,
  },
  campaignImage: {
    width: "100%",
    height: 190,
    borderRadius: 14,
    marginBottom: 4,
  },
  campaignTitle: {
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 25,
  },
  campaignYear: {
    fontSize: 12,
    fontWeight: "700",
  },
  campaignDetails: {
    fontSize: 14,
    lineHeight: 23,
  },
});
