import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import ghazawat from "../../assets/Info/kitab_al_ghazawat.json";
import {
  InfoBookPage,
  InfoDataSection,
  InfoStructuredData,
  getKitabLabel,
} from "../../components/InfoBookPage";
import {
  getKitabLocalizedField,
  getKitabLocalizedText,
  hasSelectedLanguageContent,
} from "../../components/infoBookLocalization";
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
  ["classification_guide", "Classification Guide"],
  ["glossary", "Glossary"],
  ["quran_reference_index", "Qur'an Reference Index"],
  ["key_hadith_reference_index", "Key Hadith Reference Index"],
  ["source_methodology", "Source Methodology"],
  ["source_links", "Source Links"],
  ["contextual_milestones", "Contextual Milestones"],
  ["reading_guide", "Reading Guide"],
  ["catalogue_scope", "Catalogue Scope"],
  ["other_major_events_scope", "Other Major Events Scope"],
  ["revision_metadata", "Revision Metadata"],
  ["multilingual_translation_policy", "Multilingual Translation Policy"],
];
const PRIMARY_EVENT_FIELDS = new Set([
  "commander",
  "location",
  "destination",
  "prophet_personally_present",
  "armed_encounter",
]);
const HIDDEN_EVENT_FIELDS = new Set([
  "id",
  "name",
  "name_multilingual",
  "year",
  "details",
  "outcome",
  "traditional_sequence_number",
  "event_kind",
  "combat_status",
  "combat_classification",
  "translation_review_status",
]);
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
  const [detailsExpanded, setDetailsExpanded] = React.useState(false);
  const localizedTitle = getDisplayText(event.name, languageField);
  const localizedYear = getDisplayText(
    getLocalizedEventField(event, "year", languageField),
    languageField,
  );
  const localizedDetails = getDisplayText(
    getLocalizedEventField(event, "details", languageField),
    languageField,
  );
  const localizedOutcome = getDisplayText(
    getLocalizedEventField(event, "outcome", languageField),
    languageField,
  );
  const primaryFields = Object.fromEntries(
    Object.entries(event)
      .filter(([key]) => PRIMARY_EVENT_FIELDS.has(key))
      .map(([key]) => [key, getLocalizedEventField(event, key, languageField)])
      .filter(([, value]) => value !== undefined && value !== ""),
  );
  const additionalFields = Object.fromEntries(
    Object.entries(event)
      .filter(
        ([key]) =>
          !HIDDEN_EVENT_FIELDS.has(key) &&
          !key.endsWith("_translations") &&
          !PRIMARY_EVENT_FIELDS.has(key),
      )
      .map(([key]) => [key, getLocalizedEventField(event, key, languageField)])
      .filter(([, value]) => value !== undefined && value !== ""),
  );
  const hasAdditionalFields = hasSelectedLanguageContent(
    additionalFields,
    languageField,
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
          accessibilityLabel={localizedTitle.text}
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
        {localizedTitle.text}
      </Text>
      {localizedYear.text ? (
        <Text
          style={[
            styles.campaignYear,
            {
              color: theme.colors.primary,
              backgroundColor: `${theme.colors.primary}18`,
              alignSelf: writingDir === "rtl" ? "flex-end" : "flex-start",
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {localizedYear.text}
        </Text>
      ) : null}
      {localizedDetails.text ? (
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
          {localizedDetails.text}
        </Text>
      ) : null}
      {localizedOutcome.text ? (
        <View
          style={[
            styles.campaignOutcome,
            {
              backgroundColor:
                theme.colors.elevation?.level1 || theme.colors.surface,
              borderColor: theme.colors.outlineVariant,
            },
          ]}
        >
          <Text
            style={[
              styles.outcomeLabel,
              writingDir === "rtl" && styles.outcomeLabelRtl,
              {
                color: theme.colors.primary,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {getKitabLabel("Outcome", languageField)}
          </Text>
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
            {localizedOutcome.text}
          </Text>
        </View>
      ) : null}
      {Object.keys(primaryFields).length > 0 ? (
        <View
          style={[
            styles.campaignFacts,
            { borderTopColor: theme.colors.outlineVariant },
          ]}
        >
          <InfoStructuredData
            value={primaryFields}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
            selectedLanguageValue
          />
        </View>
      ) : null}
      {hasAdditionalFields ? (
        <View
          style={[
            styles.additionalInfo,
            { borderTopColor: theme.colors.outlineVariant },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: detailsExpanded }}
            accessibilityLabel={getKitabLabel(
              detailsExpanded ? "Less Details" : "More Details",
              languageField,
            )}
            onPress={() => setDetailsExpanded((expanded) => !expanded)}
            style={({ pressed }) => [
              styles.additionalInfoButton,
              {
                opacity: pressed ? 0.7 : 1,
                flexDirection:
                  writingDir === "rtl" ? "row-reverse" : "row",
              },
            ]}
          >
            <Text
              style={[
                styles.additionalInfoLabel,
                {
                  color: theme.colors.primary,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {getKitabLabel(
                detailsExpanded ? "Less Details" : "More Details",
                languageField,
              )}
            </Text>
            <MaterialCommunityIcons
              name={detailsExpanded ? "chevron-up" : "chevron-down"}
              size={22}
              color={theme.colors.primary}
            />
          </Pressable>
          {detailsExpanded ? (
            <InfoStructuredData
              value={additionalFields}
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
              selectedLanguageValue
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

function getDisplayText(value, languageField) {
  return { text: getKitabLocalizedText(value, languageField) };
}

function getLocalizedEventField(event, field, languageField) {
  const value = getKitabLocalizedField(event, field, languageField);
  if (typeof value === "string" && value) {
    return { [languageField]: value };
  }

  const rawValue = event[field];
  return typeof rawValue === "boolean" || typeof rawValue === "number"
    ? rawValue
    : undefined;
}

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
                      borderBottomColor: theme.colors.outlineVariant,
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
                borderBottomColor: theme.colors.outlineVariant,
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
          <InfoDataSection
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
              value={
                field === "classification_guide"
                  ? ghazawat.classification_guide?.[languageField]
                  : ghazawat[field]
              }
              languageField={languageField}
              theme={theme}
              textAlign={textAlign}
              writingDir={writingDir}
              selectedLanguageValue={field === "classification_guide"}
            />
          ))}
        </>
      )}
    </InfoBookPage>
  );
}

const styles = StyleSheet.create({
  groupTitle: {
    fontSize: 21,
    fontWeight: "800",
    lineHeight: 30,
    marginTop: 12,
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  campaign: {
    padding: 16,
    marginBottom: 14,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  campaignImage: {
    width: "100%",
    height: 190,
    borderRadius: 14,
    marginBottom: 4,
  },
  campaignTitle: {
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 27,
  },
  campaignYear: {
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    fontSize: 12,
    fontWeight: "800",
  },
  campaignDetails: {
    fontSize: 14,
    lineHeight: 24,
  },
  campaignOutcome: {
    padding: 13,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 5,
  },
  outcomeLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  outcomeLabelRtl: {
    letterSpacing: 0,
    textTransform: "none",
  },
  campaignFacts: {
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  additionalInfo: {
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  additionalInfoButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  additionalInfoLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 22,
  },
});
