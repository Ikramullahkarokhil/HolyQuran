import React, { memo, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import GeneralModal from "../../components/GeneralModal";
import FloatingLanguagePickerModal from "../../components/FloatingLanguagePickerModal";
import { useAppLanguageStore } from "../../components/store/store";
import {
  getInfoLanguageField,
  getLocalizedInfoReference,
  getLocalizedInfoSectionTitle,
  getLocalizedInfoText,
  INFO_BOOKS,
} from "../../components/infoBooks";
import {
  getTextAlignment,
  getWritingDirection,
} from "../../components/utils/rtlUtils";

const INFO_LABELS = {
  en: {
    back: "Back",
    info: "About this topic",
    unavailable: "This topic is unavailable",
    noDetails: "No details available",
    lessons: "Lessons",
    references: "References",
    overview: "Overview",
    majorExpeditions: "Major expeditions",
    keyLessons: "Key lessons",
    notes: "Notes",
    selectTranslation: "Choose translation language",
  },
  pa: {
    back: "شاته",
    info: "د دې موضوع په اړه",
    unavailable: "دا موضوع شتون نه لري",
    noDetails: "نور معلومات نشته",
    lessons: "درسونه",
    references: "سرچینې",
    overview: "لنډه کتنه",
    majorExpeditions: "لویې غزاوې",
    keyLessons: "مهم درسونه",
    notes: "یادښتونه",
    selectTranslation: "د ژباړې ژبه وټاکئ",
  },
  da: {
    back: "بازگشت",
    info: "درباره این موضوع",
    unavailable: "این موضوع در دسترس نیست",
    noDetails: "جزئیاتی موجود نیست",
    lessons: "درس‌ها",
    references: "مراجع",
    overview: "مرور کلی",
    majorExpeditions: "غزوات بزرگ",
    keyLessons: "درس‌های کلیدی",
    notes: "یادداشت‌ها",
    selectTranslation: "انتخاب زبان ترجمه",
  },
  ar: {
    back: "رجوع",
    info: "حول هذا الموضوع",
    unavailable: "هذا الموضوع غير متاح",
    noDetails: "لا تتوفر تفاصيل",
    lessons: "الدروس",
    references: "المراجع",
    overview: "نظرة عامة",
    majorExpeditions: "أبرز الغزوات والسرايا",
    keyLessons: "أهم الدروس",
    notes: "ملاحظات",
    selectTranslation: "اختر لغة الترجمة",
  },
};

/* ─── Small reusable pieces ─────────────────────────────────────── */

const HeaderButton = memo(({ onPress, label, theme, children, isAction }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    hitSlop={12}
    style={({ pressed }) => [
      styles.headerBtn,
      {
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.outlineVariant,
        opacity: pressed ? 0.75 : 1,
      },
      isAction && styles.headerAction,
    ]}
  >
    {children}
  </Pressable>
));
HeaderButton.displayName = "HeaderButton";

const SectionBlock = memo(
  ({
    bookId,
    section,
    index,
    languageField,
    labels,
    theme,
    textAlign,
    writingDir,
  }) => (
    <View style={styles.section}>
      {/* Number + title */}
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionIndex, { color: theme.colors.primary }]}>
          {String(index + 1).padStart(2, "0")}
        </Text>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.onSurface,
              textAlign,
              writingDirection: writingDir,
            },
          ]}
        >
          {getLocalizedInfoSectionTitle(bookId, section.section, languageField)}
        </Text>
      </View>

      {/* Evidence quote */}
      {section.evidence && languageField === "arabic" ? (
        <View style={styles.quoteRow}>
          <MaterialCommunityIcons
            name="format-quote-open"
            size={16}
            color={theme.colors.onSurfaceVariant}
            style={styles.quoteIcon}
          />
          <Text
            style={[
              styles.quoteText,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign: "right",
                writingDirection: "rtl",
              },
            ]}
          >
            {section.evidence}
          </Text>
        </View>
      ) : null}

      {/* Points */}
      {section.points?.map((point, pointIndex) => {
        const translatedPoint = getLocalizedInfoText(point, languageField);
        const arabicPoint =
          typeof point === "object" ? point.arabic : undefined;

        return (
          <View
            key={`${section.section}-${pointIndex}`}
            style={[
              styles.point,
              pointIndex > 0 && {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: theme.colors.outlineVariant,
              },
            ]}
          >
            {arabicPoint && languageField === "arabic" ? (
              <Text
                style={[styles.pointArabic, { color: theme.colors.onSurface }]}
              >
                {arabicPoint}
              </Text>
            ) : null}
            {translatedPoint && translatedPoint !== arabicPoint ? (
              <Text
                style={[
                  styles.pointTranslation,
                  {
                    color: theme.colors.onSurfaceVariant,
                    textAlign,
                    writingDirection: writingDir,
                  },
                ]}
              >
                {translatedPoint}
              </Text>
            ) : null}
          </View>
        );
      })}

      {!section.points?.length && (
        <Text
          style={[
            styles.body,
            {
              color: theme.colors.onSurfaceVariant,
              textAlign: "left",
              writingDirection: "ltr",
            },
          ]}
        >
          {labels.noDetails}
        </Text>
      )}
    </View>
  ),
);
SectionBlock.displayName = "SectionBlock";

const EventBlock = memo(
  ({ event, languageField, labels, theme, textAlign, writingDir }) => {
    const name = getLocalizedInfoText(event.name, languageField);

    return (
      <View style={styles.event}>
        <View style={styles.eventHeader}>
          <MaterialCommunityIcons
            name="map-marker-outline"
            size={18}
            color={theme.colors.primary}
          />
          <Text
            style={[
              styles.eventTitle,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
                flex: 1,
              },
            ]}
          >
            {name}
          </Text>
        </View>

        {event.year ? (
          <Text style={[styles.eventYear, { color: theme.colors.primary }]}>
            {event.year}
          </Text>
        ) : null}

        {event.details ? (
          <Text
            style={[
              styles.body,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {getLocalizedInfoText(event.details, languageField)}
          </Text>
        ) : null}

        {event.lessons ? (
          <InfoText
            icon="lightbulb-outline"
            label={labels.lessons}
            value={event.lessons}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        ) : null}

        {event.key_references ? (
          <InfoText
            icon="book-open-outline"
            label={labels.references}
            value={event.key_references}
            languageField={languageField}
            isReference
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        ) : null}
      </View>
    );
  },
);
EventBlock.displayName = "EventBlock";

const InfoText = ({
  icon,
  label,
  value,
  languageField,
  isReference = false,
  theme,
  textAlign,
  writingDir,
}) => {
  const isPlainText =
    !isReference &&
    (typeof value === "string" ||
      (Array.isArray(value) && value.every((item) => typeof item === "string")));
  const localize = isReference
    ? (item) => getLocalizedInfoReference(item, languageField)
    : (item) => getLocalizedInfoText(item, languageField);
  const contentTextAlign = isReference
    ? getTextAlignment(languageField)
    : textAlign;
  const contentWritingDir = isReference
    ? getWritingDirection(languageField)
    : writingDir;

  return (
    <View style={styles.infoBlock}>
      <View style={styles.infoLabelRow}>
        <MaterialCommunityIcons
          name={icon}
          size={15}
          color={theme.colors.primary}
        />
        <Text style={[styles.infoLabel, { color: theme.colors.primary }]}>
          {label}
        </Text>
      </View>
      <Text
        style={[
          styles.body,
          {
            color: theme.colors.onSurfaceVariant,
            textAlign: isPlainText ? "left" : contentTextAlign,
            writingDirection: isPlainText ? "ltr" : contentWritingDir,
          },
        ]}
      >
        {Array.isArray(value)
          ? value.map(localize).join("\n")
          : localize(value)}
      </Text>
    </View>
  );
};

/* ─── Main screen ───────────────────────────────────────────────── */

const Info = () => {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { language } = useAppLanguageStore();
  const { topic } = useLocalSearchParams();
  const [infoVisible, setInfoVisible] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [contentLanguage, setContentLanguage] = useState(() => {
    const appLanguageField = getInfoLanguageField(language);
    return appLanguageField === "arabic" ? "english" : appLanguageField;
  });

  const topicId = Array.isArray(topic) ? topic[0] : topic;
  const book = INFO_BOOKS.find((item) => item.id === topicId);
  const languageField = contentLanguage;
  const textAlign = getTextAlignment(contentLanguage);
  const writingDir = getWritingDirection(contentLanguage);
  const interfaceWritingDir = getWritingDirection(language);

  const labels = useMemo(
    () =>
      INFO_LABELS[language] ||
      INFO_LABELS[
        language === "pashto"
          ? "pa"
          : language === "dari"
            ? "da"
            : language === "arabic"
              ? "ar"
              : "en"
      ],
    [language],
  );

  const translationOptions = useMemo(
    () => [
      { label: t("English"), value: "english", icon: "translate" },
      { label: t("Pashto"), value: "pashto", icon: "translate" },
      { label: t("Dari"), value: "dari", icon: "translate" },
      { label: t("Arabic"), value: "arabic", icon: "translate" },
    ],
    [t],
  );

  /* ── Not found ── */
  if (!book) {
    return (
      <View
        style={[
          styles.container,
          styles.centered,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <MaterialCommunityIcons
          name="book-alert-outline"
          size={40}
          color={theme.colors.onSurfaceVariant}
        />
        <Text style={[styles.notFoundTitle, { color: theme.colors.onSurface }]}>
          {labels.unavailable}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: theme.colors.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.primaryBtnText,
              { color: theme.colors.buttonText || "#fff" },
            ]}
          >
            {labels.back}
          </Text>
        </Pressable>
      </View>
    );
  }

  const title = getLocalizedInfoText(book.data.title, languageField);
  const description = getLocalizedInfoText(
    book.data.description,
    languageField,
  );
  const mainSections = book.data.main_sections;
  const historySections = [
    book.data.early_madinah_expeditions,
    book.data.final_prophetic_expedition,
  ].filter(Boolean);

  return (
    <View
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      {/* Header follows the compact action layout used by the Duas reader. */}
      <View
        style={[
          styles.pillHeader,
          {
            paddingTop: insets.top + 6,
          },
        ]}
      >
        <View style={styles.pillRow}>
          <HeaderButton
            onPress={() => router.back()}
            label={labels.back}
            theme={theme}
          >
            <MaterialCommunityIcons
              name={
                interfaceWritingDir === "rtl" ? "arrow-right" : "arrow-left"
              }
              size={20}
              color={theme.colors.onSurface}
            />
          </HeaderButton>

          <View
            style={[
              styles.titleCapsule,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.outlineVariant,
              },
            ]}
          >
            <Text
              style={[
                styles.pillTitle,
                {
                  color: theme.colors.onSurface,
                  writingDirection: writingDir,
                },
              ]}
              numberOfLines={1}
            >
              {title}
            </Text>
          </View>

          <HeaderButton
            onPress={() => setInfoVisible(true)}
            label={labels.info}
            theme={theme}
          >
            <MaterialCommunityIcons
              name="information-outline"
              size={20}
              color={theme.colors.onSurface}
            />
          </HeaderButton>

          <HeaderButton
            onPress={() => setPickerVisible(true)}
            label={labels.selectTranslation}
            theme={theme}
            isAction
          >
            <MaterialCommunityIcons
              name="translate"
              size={20}
              color={theme.colors.onSurface}
            />
          </HeaderButton>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + 64,
            paddingBottom: insets.bottom + 40,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero intro ── */}
        <View style={styles.hero}>
          <Text
            style={[
              styles.heroTitle,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {title}
          </Text>
          {description ? (
            <Text
              style={[
                styles.heroDesc,
                {
                  color: theme.colors.onSurfaceVariant,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {description}
            </Text>
          ) : null}
        </View>

        {/* ── Overview ── */}
        {book.data.periodization ? (
          <View style={styles.block}>
            <View style={styles.blockLabelRow}>
              <MaterialCommunityIcons
                name="timeline-text-outline"
                size={16}
                color={theme.colors.primary}
              />
              <Text
                style={[styles.blockLabel, { color: theme.colors.primary }]}
              >
                {labels.overview}
              </Text>
            </View>
            <Text
              style={[
                styles.body,
                {
                  color: theme.colors.onSurfaceVariant,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {getLocalizedInfoText(book.data.periodization, languageField)}
            </Text>
          </View>
        ) : null}

        {/* ── Main sections ── */}
        {mainSections?.map((section, index) => (
          <SectionBlock
            key={`${book.id}-section-${index}`}
            bookId={book.id}
            section={section}
            index={index}
            languageField={languageField}
            labels={labels}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        ))}

        {/* ── History groups ── */}
        {historySections.map((section, sectionIndex) => (
          <View key={`${book.id}-history-${sectionIndex}`}>
            <Text
              style={[
                styles.groupHeading,
                {
                  color: theme.colors.onSurface,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {getLocalizedInfoSectionTitle(
                book.id,
                section.section,
                languageField,
              )}
            </Text>
            {section.points?.map((event, index) => (
              <EventBlock
                key={`${book.id}-history-${sectionIndex}-${index}`}
                event={event}
                languageField={languageField}
                labels={labels}
                theme={theme}
                textAlign={textAlign}
                writingDir={writingDir}
              />
            ))}
          </View>
        ))}

        {/* ── Major expeditions ── */}
        {book.data.main_ghazawat ? (
          <View>
            <Text
              style={[
                styles.groupHeading,
                {
                  color: theme.colors.onSurface,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {labels.majorExpeditions}
            </Text>
            {book.data.main_ghazawat.map((event, index) => (
              <EventBlock
                key={`${book.id}-expedition-${index}`}
                event={event}
                languageField={languageField}
                labels={labels}
                theme={theme}
                textAlign={textAlign}
                writingDir={writingDir}
              />
            ))}
          </View>
        ) : null}

        {/* ── Key lessons ── */}
        {book.data.thematic_lessons ? (
          <InfoText
            icon="lightbulb-outline"
            label={labels.keyLessons}
            value={book.data.thematic_lessons}
            languageField={languageField}
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        ) : null}

        {/* ── References ── */}
        {book.data.key_hadith_references || book.data.key_references ? (
          <InfoText
            icon="book-open-outline"
            label={labels.references}
            value={book.data.key_hadith_references || book.data.key_references}
            languageField={languageField}
            isReference
            theme={theme}
            textAlign={textAlign}
            writingDir={writingDir}
          />
        ) : null}

        {/* ── Notes ── */}
        {book.data.notes ? (
          <View style={styles.notes}>
            <Text
              style={[styles.notesTitle, { color: theme.colors.onSurface }]}
            >
              {labels.notes}
            </Text>
            <Text
              style={[
                styles.body,
                {
                  color: theme.colors.onSurfaceVariant,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {getLocalizedInfoText(book.data.notes, languageField)}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <FloatingLanguagePickerModal
        visible={pickerVisible}
        title={labels.selectTranslation}
        options={translationOptions}
        selectedValue={contentLanguage}
        onSelect={setContentLanguage}
        onClose={() => setPickerVisible(false)}
        writingDirection={interfaceWritingDir}
        textAlign={getTextAlignment(language)}
      />
      <GeneralModal
        visible={infoVisible}
        title={title}
        onClose={() => setInfoVisible(false)}
        writingDirection={writingDir}
        textAlign={textAlign}
      >
        <ScrollView
          bounces={false}
          contentContainerStyle={styles.infoModalContent}
          showsVerticalScrollIndicator={false}
        >
          <Text
            style={[
              styles.infoModalText,
              {
                color: theme.colors.onSurfaceVariant,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {description}
          </Text>
        </ScrollView>
      </GeneralModal>
    </View>
  );
};

export default Info;

/* ─── Styles ────────────────────────────────────────────────────── */

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  /* Compact action header */
  pillHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 14,
  },
  pillRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 2 },
    }),
  },
  headerAction: {
    opacity: 0.9,
  },
  titleCapsule: {
    flex: 1,
    minHeight: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 2 },
    }),
  },
  pillTitle: {
    fontSize: 14,
    fontWeight: "800",
    textAlign: "center",
  },

  /* Scroll */
  scrollContent: {
    paddingHorizontal: 20,
  },

  /* Hero */
  hero: {
    paddingTop: 20,
    paddingBottom: 28,
    gap: 10,
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "700",
    lineHeight: 34,
    letterSpacing: -0.3,
  },
  heroDesc: {
    fontSize: 15.5,
    lineHeight: 24,
  },

  /* Generic block (overview etc.) */
  block: {
    marginBottom: 28,
    gap: 8,
  },
  blockLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  blockLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },

  /* Section */
  section: {
    marginBottom: 32,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  sectionIndex: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.5,
    marginTop: 3,
    minWidth: 28,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 26,
  },

  /* Quote */
  quoteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingLeft: 2,
  },
  quoteIcon: {
    marginTop: 3,
  },
  quoteText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 26,
    fontStyle: "italic",
  },

  /* Point */
  point: {
    gap: 6,
    paddingTop: 14,
    paddingBottom: 2,
  },
  pointArabic: {
    fontSize: 17.5,
    lineHeight: 30,
    textAlign: "right",
    writingDirection: "rtl",
  },
  pointTranslation: {
    fontSize: 15,
    lineHeight: 24,
  },

  /* Group heading (history / expeditions) */
  groupHeading: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 28,
    marginTop: 12,
    marginBottom: 16,
  },

  /* Event */
  event: {
    marginBottom: 26,
    gap: 8,
  },
  eventHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  eventTitle: {
    fontSize: 16.5,
    fontWeight: "700",
    lineHeight: 24,
  },
  eventYear: {
    fontSize: 12.5,
    fontWeight: "600",
    letterSpacing: 0.2,
    marginLeft: 26,
  },

  /* Body text */
  body: {
    fontSize: 15,
    lineHeight: 24,
  },

  /* InfoText (lessons / references) */
  infoBlock: {
    marginVertical: 18,
    gap: 6,
  },
  infoLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },

  /* Notes */
  notes: {
    marginTop: 12,
    paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128,128,128,0.25)",
    gap: 8,
  },
  notesTitle: {
    fontSize: 16,
    fontWeight: "700",
  },

  /* Not found */
  centered: {
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 16,
  },
  notFoundTitle: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  primaryBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  infoModalContent: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  infoModalText: {
    fontSize: 15,
    lineHeight: 25,
  },
});
