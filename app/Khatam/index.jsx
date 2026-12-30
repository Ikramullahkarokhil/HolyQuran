import React, { useMemo } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Icon, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import useKhatamStore from "../../components/store/useKhatamStore";
import Animated from "react-native-reanimated";
import { motionEntering } from "../../components/AnimationEngine";

const DURATIONS = [7, 15, 30, 60, 90];

const Khatam = () => {
  const theme = useTheme();
  const { t } = useTranslation();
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
      text: theme.colors.onSurface,
      muted: theme.colors.onSurfaceVariant,
      surface: theme.colors.surface,
      border: theme.colors.outlineVariant,
    }),
    [theme],
  );

  const progress = completedJuz.length / 30;
  const remaining = 30 - completedJuz.length;
  const targetPerDay = durationDays ? (30 / durationDays).toFixed(1) : "0";

  return (
    <Animated.ScrollView
      entering={motionEntering("fadeUp", 0)}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + 32 },
      ]}
    >
      <View
        style={[
          styles.summary,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.summaryTop}>
          <View
            style={[
              styles.summaryIcon,
              { backgroundColor: `${colors.accent}18` },
            ]}
          >
            <Icon source="book-check-outline" size={28} color={colors.accent} />
          </View>
          <View style={styles.summaryText}>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>
              {t("Khatam Plan")}
            </Text>
            <Text style={[styles.progressText, { color: colors.text }]}>
              {completedJuz.length} / 30 {t("Paras")}
            </Text>
          </View>
        </View>

        <View
          style={[
            styles.progressTrack,
            { backgroundColor: `${colors.accent}18` },
          ]}
        >
          <View
            style={[
              styles.progressFill,
              { width: `${progress * 100}%`, backgroundColor: colors.accent },
            ]}
          />
        </View>

        <View style={styles.statsRow}>
          <View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {remaining}
            </Text>
            <Text style={[styles.statLabel, { color: colors.muted }]}>
              {t("Remaining")}
            </Text>
          </View>
          <View>
            <Text style={[styles.statValue, { color: colors.text }]}>
              {targetPerDay}
            </Text>
            <Text style={[styles.statLabel, { color: colors.muted }]}>
              {t("Paras per day")}
            </Text>
          </View>
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        {t("Plan duration")}
      </Text>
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
                  backgroundColor: active ? colors.accent : colors.surface,
                  borderColor: active ? colors.accent : colors.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.durationText,
                  { color: active ? "#fff" : colors.muted },
                ]}
              >
                {days}d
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
          <Icon source="play" size={20} color="#fff" />
          <Text style={styles.primaryButtonText}>{t("Start Khatam")}</Text>
        </Pressable>
      ) : (
        <View
          style={[
            styles.startedBanner,
            { backgroundColor: `${colors.accent}12`, borderColor: colors.border },
          ]}
        >
          <Icon source="calendar-check" size={20} color={colors.accent} />
          <Text style={[styles.startedText, { color: colors.text }]}>
            {t("Plan started")}
          </Text>
          <Pressable onPress={resetPlan} hitSlop={10}>
            <Text style={[styles.resetText, { color: colors.accent }]}>
              {t("Reset")}
            </Text>
          </Pressable>
        </View>
      )}

      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        {t("Mark completed Paras")}
      </Text>
      <View style={styles.juzGrid}>
        {Array.from({ length: 30 }, (_, index) => index + 1).map((juz) => {
          const completed = completedJuz.includes(juz);
          return (
            <Pressable
              key={juz}
              onPress={() => toggleJuz(juz)}
              style={[
                styles.juzButton,
                {
                  backgroundColor: completed
                    ? colors.accent
                    : colors.surface,
                  borderColor: completed ? colors.accent : colors.border,
                },
              ]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: completed }}
              accessibilityLabel={`${t("Para")} ${juz}`}
            >
              {completed ? (
                <Icon source="check" size={17} color="#fff" />
              ) : null}
              <Text
                style={[
                  styles.juzText,
                  { color: completed ? "#fff" : colors.text },
                ]}
              >
                {juz}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.ScrollView>
  );
};

export default Khatam;

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  summary: { borderWidth: 1, borderRadius: 20, padding: 16 },
  summaryTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  summaryIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  summaryText: { flex: 1 },
  eyebrow: { fontSize: 12, fontWeight: "700", textTransform: "uppercase" },
  progressText: { fontSize: 20, fontWeight: "800", marginTop: 3 },
  progressTrack: { height: 8, borderRadius: 999, marginTop: 16, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  statsRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 16 },
  statValue: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  statLabel: { fontSize: 12, marginTop: 2, textAlign: "center" },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginTop: 8 },
  durationRow: { flexDirection: "row", gap: 8 },
  durationChip: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  durationText: { fontWeight: "700" },
  primaryButton: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  startedBanner: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  startedText: { flex: 1, fontWeight: "700" },
  resetText: { fontWeight: "800" },
  juzGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  juzButton: { width: "17.4%", height: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 2 },
  juzText: { fontSize: 15, fontWeight: "800" },
});
