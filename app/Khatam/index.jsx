import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Animated from "react-native-reanimated";
import useKhatamStore from "../../components/store/useKhatamStore";
import { motionEntering } from "../../components/AnimationEngine";

const DURATIONS = [7, 15, 30, 60, 90];
const TOTAL_PARAS = 30;

const Khatam = () => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const {
    durationDays,
    startDate,
    completedJuz,
    setDurationDays,
    startPlan,
    toggleJuz,
    resetPlan,
  } = useKhatamStore();

  const colors = useMemo(
    () => ({
      accent: theme.colors.progressColor || theme.colors.primary,
      accentOn: theme.dark ? "#081725" : "#ffffff",
      accentOnMuted: theme.dark
        ? "rgba(8, 23, 37, 0.72)"
        : "rgba(255, 255, 255, 0.78)",
      text: theme.colors.onSurface,
      muted: theme.colors.onSurfaceVariant || theme.colors.onSurface,
      surface: theme.colors.surface,
      border: theme.colors.outlineVariant,
      background: theme.colors.background,
    }),
    [theme],
  );

  const completedCount = completedJuz.length;
  const remaining = TOTAL_PARAS - completedCount;
  const progress = completedCount / TOTAL_PARAS;
  const targetPerDay = (TOTAL_PARAS / durationDays).toFixed(1);
  const startedLabel = startDate
    ? new Date(startDate).toLocaleDateString(i18n.language, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Animated.ScrollView
      entering={motionEntering("fadeUp", 0)}
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.pageHeading}>
        <Text style={[styles.pageTitle, { color: colors.text }]}>
          {t("Khatam Plan")}
        </Text>
        <Text style={[styles.pageSubtitle, { color: colors.muted }]}>
          {t("Your steady Quran journey, one Para at a time")}
        </Text>
      </View>

      <View
        style={[
          styles.summaryCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryHeader}>
          <View
            style={[
              styles.summaryIcon,
              { backgroundColor: `${colors.accent}18` },
            ]}
          >
            <Icon source="book-check-outline" size={24} color={colors.accent} />
          </View>
          <View style={styles.summaryTitleGroup}>
            <Text style={[styles.summaryEyebrow, { color: colors.muted }]}>
              {t("Quran progress")}
            </Text>
            <Text style={[styles.summaryTitle, { color: colors.text }]}>
              {remaining === 0
                ? t("Khatam completed")
                : t("One Para at a time")}
            </Text>
          </View>
          <View
            style={[
              styles.percentBadge,
              { backgroundColor: `${colors.accent}18` },
            ]}
          >
            <Text style={[styles.percentText, { color: colors.accent }]}>
              {Math.round(progress * 100)}%
            </Text>
          </View>
        </View>

        <View style={styles.progressNumbers}>
          <Text style={[styles.completedValue, { color: colors.text }]}>
            {completedCount}
          </Text>
          <Text style={[styles.totalValue, { color: colors.muted }]}>
            / {TOTAL_PARAS} {t("Paras")}
          </Text>
        </View>
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: `${colors.accent}18` },
          ]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: TOTAL_PARAS, now: completedCount }}
          accessibilityLabel={t("Quran progress")}
        >
          <View
            style={[
              styles.progressFill,
              {
                width: `${progress * 100}%`,
                backgroundColor: colors.accent,
              },
            ]}
          />
        </View>
        <Text style={[styles.progressCaption, { color: colors.muted }]}>
          {t("{{count}} of 30 completed", { count: completedCount })}
        </Text>

        <View style={styles.statsRow}>
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.statIcon,
                { backgroundColor: `${colors.accent}18` },
              ]}
            >
              <Icon
                source="book-open-outline"
                size={17}
                color={colors.accent}
              />
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {remaining}
            </Text>
            <Text style={[styles.statLabel, { color: colors.muted }]}>
              {t("Remaining")}
            </Text>
          </View>
          <View
            style={[
              styles.statCard,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.statIcon,
                { backgroundColor: `${colors.accent}18` },
              ]}
            >
              <Icon source="calendar-clock" size={17} color={colors.accent} />
            </View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {targetPerDay}
            </Text>
            <Text style={[styles.statLabel, { color: colors.muted }]}>
              {t("Paras per day")}
            </Text>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.paceCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.sectionHeading}>
          <View style={styles.sectionTitleGroup}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t("Choose your pace")}
            </Text>
            <Text style={[styles.sectionSubtitle, { color: colors.muted }]}>
              {t("Plan duration")}
            </Text>
          </View>
          <View
            style={[
              styles.durationSummary,
              { backgroundColor: `${colors.accent}18` },
            ]}
          >
            <Text
              style={[styles.durationSummaryText, { color: colors.accent }]}
            >
              {durationDays} {t("days")}
            </Text>
          </View>
        </View>

        <View style={styles.durationRow}>
          {DURATIONS.map((days) => {
            const active = durationDays === days;
            return (
              <Pressable
                key={days}
                onPress={() => setDurationDays(days)}
                style={[
                  styles.durationChip,
                  {
                    backgroundColor: active ? colors.accent : colors.background,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${days} ${t("days")}`}
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.durationNumber,
                    { color: active ? colors.accentOn : colors.text },
                  ]}
                >
                  {days}
                </Text>
                <Text
                  style={[
                    styles.durationUnit,
                    {
                      color: active ? colors.accentOnMuted : colors.muted,
                    },
                  ]}
                >
                  {t("days")}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {!startDate ? (
          <Pressable
            onPress={() => startPlan(durationDays)}
            style={[styles.primaryButton, { backgroundColor: colors.accent }]}
            accessibilityRole="button"
          >
            <Icon source="play" size={19} color={colors.accentOn} />
            <Text
              style={[styles.primaryButtonText, { color: colors.accentOn }]}
            >
              {t("Start Khatam")}
            </Text>
            <Icon source="arrow-right" size={18} color={colors.accentOn} />
          </Pressable>
        ) : (
          <View
            style={[
              styles.startedBanner,
              {
                backgroundColor: `${colors.accent}12`,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.startedIcon,
                { backgroundColor: `${colors.accent}18` },
              ]}
            >
              <Icon source="calendar-check" size={18} color={colors.accent} />
            </View>
            <View style={styles.startedCopy}>
              <Text style={[styles.startedTitle, { color: colors.text }]}>
                {t("Plan started")}
              </Text>
              <Text style={[styles.startedDate, { color: colors.muted }]}>
                {t("Started {{date}}", { date: startedLabel })}
              </Text>
            </View>
            <Pressable
              onPress={resetPlan}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("Reset")}
            >
              <Text style={[styles.resetText, { color: colors.accent }]}>
                {t("Reset")}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.gridSection}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionTitleGroup}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t("Mark completed Paras")}
            </Text>
            <Text style={[styles.sectionSubtitle, { color: colors.muted }]}>
              {t("Tap each Para as you finish it")}
            </Text>
          </View>
          <Text style={[styles.gridCount, { color: colors.accent }]}>
            {completedCount}/{TOTAL_PARAS}
          </Text>
        </View>

        <View style={styles.juzGrid}>
          {Array.from({ length: TOTAL_PARAS }, (_, index) => index + 1).map(
            (juz) => {
              const completed = completedJuz.includes(juz);
              return (
                <Pressable
                  key={juz}
                  onPress={() => toggleJuz(juz)}
                  style={[
                    styles.juzButton,
                    {
                      backgroundColor: completed
                        ? `${colors.accent}18`
                        : colors.surface,
                      borderColor: completed ? colors.accent : colors.border,
                    },
                  ]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: completed }}
                  accessibilityLabel={`${t("Para")} ${juz}`}
                >
                  <Text
                    style={[
                      styles.juzText,
                      { color: completed ? colors.accent : colors.text },
                    ]}
                  >
                    {juz}
                  </Text>
                  {completed ? (
                    <Icon source="check" size={14} color={colors.accent} />
                  ) : null}
                </Pressable>
              );
            },
          )}
        </View>
      </View>
    </Animated.ScrollView>
  );
};

export default Khatam;

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 16 },
  pageHeading: { gap: 4 },
  pageTitle: { fontSize: 25, fontWeight: "800", letterSpacing: -0.4 },
  pageSubtitle: { fontSize: 13, lineHeight: 19 },
  summaryCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 17,
  },
  summaryHeader: { flexDirection: "row", alignItems: "center", gap: 11 },
  summaryIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryTitleGroup: { flex: 1, gap: 3 },
  summaryEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  summaryTitle: { fontSize: 15, fontWeight: "800" },
  percentBadge: {
    minWidth: 48,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: "center",
  },
  percentText: { fontSize: 12, fontWeight: "800" },
  progressNumbers: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 16,
  },
  completedValue: { fontSize: 34, lineHeight: 40, fontWeight: "800" },
  totalValue: { fontSize: 14, fontWeight: "600", marginStart: 5 },
  progressTrack: { height: 9, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  progressCaption: { fontSize: 11, marginTop: 7 },
  statsRow: { flexDirection: "row", gap: 10, marginTop: 16 },
  statCard: {
    flex: 1,
    minHeight: 94,
    padding: 11,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statIcon: {
    width: 29,
    height: 29,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 5,
  },
  statValue: { fontSize: 17, fontWeight: "800" },
  statLabel: { fontSize: 11, marginTop: 2, textAlign: "center" },
  paceCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 16,
    gap: 14,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionTitleGroup: { flex: 1, gap: 3 },
  sectionTitle: { fontSize: 16, fontWeight: "800" },
  sectionSubtitle: { fontSize: 11, lineHeight: 16 },
  durationSummary: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  durationSummaryText: { fontSize: 11, fontWeight: "800" },
  durationRow: { flexDirection: "row", gap: 7 },
  durationChip: {
    flex: 1,
    minHeight: 57,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  durationNumber: { fontSize: 17, fontWeight: "800" },
  durationUnit: { fontSize: 9, fontWeight: "600" },
  primaryButton: {
    minHeight: 50,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
    paddingHorizontal: 14,
  },
  primaryButtonText: { fontSize: 14, fontWeight: "800", flex: 1 },
  startedBanner: {
    minHeight: 62,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  startedIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  startedCopy: { flex: 1, gap: 2 },
  startedTitle: { fontSize: 12, fontWeight: "800" },
  startedDate: { fontSize: 10 },
  resetText: { fontSize: 11, fontWeight: "800" },
  gridSection: { gap: 12 },
  gridCount: { fontSize: 12, fontWeight: "800" },
  juzGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  juzButton: {
    width: "17%",
    minHeight: 54,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 2,
  },
  juzText: { fontSize: 14, fontWeight: "800" },
});
