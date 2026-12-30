import React, { useMemo } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { motionEntering } from "../../components/AnimationEngine";
import { Icon, useTheme } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import useQuranProgressStore from "../../components/store/useQuranProgressStore";

const GOALS = [1, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100];

const getDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

const DailyListening = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const goalVerses = useQuranProgressStore((state) => state.goalVerses);
  const setGoalVerses = useQuranProgressStore(
    (state) => state.setGoalVerses,
  );
  const todayPlayedDate = useQuranProgressStore(
    (state) => state.todayPlayedDate,
  );
  const playedVerseIds = useQuranProgressStore(
    (state) => state.playedVerseIds,
  );
  const lastSurah = useQuranProgressStore((state) => state.lastSurah);
  const lastAyah = useQuranProgressStore((state) => state.lastAyah);
  const activeDays = useQuranProgressStore((state) => state.activeDays);

  const todayCount =
    todayPlayedDate === getDateKey() ? playedVerseIds?.length || 0 : 0;
  const progress = Math.min(1, todayCount / Math.max(1, goalVerses));
  const completed = todayCount >= goalVerses;

  const colors = useMemo(
    () => ({
      accent: theme.colors.progressColor || theme.colors.primary,
      text: theme.colors.onSurface,
      secondary: theme.colors.onSurfaceVariant,
      surface: theme.colors.surface,
      border: theme.colors.outlineVariant,
      background: theme.colors.background,
    }),
    [theme],
  );

  const startListening = () => {
    if (lastSurah && lastAyah) {
      router.push({
        pathname: "/SurahDetails",
        params: {
          surahId: String(lastSurah),
          ayahId: String(lastAyah),
        },
      });
      return;
    }
    router.replace("/(tabs)/home");
  };

  const week = useMemo(() => {
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - offset);
      const key = getDateKey(date);
      days.push({
        key,
        label: date.toLocaleDateString([], { weekday: "narrow" }),
        active: activeDays?.includes(key),
      });
    }
    return days;
  }, [activeDays]);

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
      <Animated.View
        entering={FadeInDown.duration(320)}
        style={[
          styles.hero,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.heroTop}>
          <View
            style={[
              styles.heroIcon,
              { backgroundColor: `${colors.accent}18` },
            ]}
          >
            <Icon
              source={completed ? "check-circle" : "headphones"}
              size={28}
              color={colors.accent}
            />
          </View>
          <View style={styles.heroText}>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>
              {t("Daily listening goal")}
            </Text>
            <Text style={[styles.heroTitle, { color: colors.text }]}>
              {todayCount} / {goalVerses}
            </Text>
            <Text style={[styles.heroSubtitle, { color: colors.secondary }]}>
              {completed
                ? t("Goal completed")
                : t("Verses played today")}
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
              {
                width: `${progress * 100}%`,
                backgroundColor: colors.accent,
              },
            ]}
          />
        </View>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.delay(60).duration(320)}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t("Daily target")}
        </Text>
        <Text style={[styles.sectionSubtitle, { color: colors.secondary }]}>
          {t("Choose how many verses you want to play each day")}
        </Text>

        <View style={styles.targetStepper}>
          <Pressable
            onPress={() => setGoalVerses(goalVerses - 1)}
            disabled={goalVerses <= 1}
            style={[
              styles.stepperButton,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                opacity: goalVerses <= 1 ? 0.42 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t("Decrease daily target")}
          >
            <Icon source="minus" size={20} color={colors.text} />
          </Pressable>
          <View style={styles.targetValue}>
            <Text style={[styles.targetValueNumber, { color: colors.text }]}>
              {goalVerses}
            </Text>
            <Text
              style={[styles.targetValueLabel, { color: colors.secondary }]}
            >
              {t("verses per day")}
            </Text>
          </View>
          <Pressable
            onPress={() => setGoalVerses(goalVerses + 1)}
            disabled={goalVerses >= 100}
            style={[
              styles.stepperButton,
              {
                backgroundColor: `${colors.accent}12`,
                borderColor: `${colors.accent}35`,
                opacity: goalVerses >= 100 ? 0.42 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t("Increase daily target")}
          >
            <Icon source="plus" size={20} color={colors.accent} />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.goalChips}
          keyboardShouldPersistTaps="handled"
        >
          {GOALS.map((goal) => {
            const active = goal === goalVerses;
            return (
              <Pressable
                key={goal}
                onPress={() => setGoalVerses(goal)}
                style={[
                  styles.goalChip,
                  {
                    backgroundColor: active
                      ? colors.accent
                      : colors.background,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
              >
                <Text
                  style={[
                    styles.goalChipText,
                    { color: active ? "#fff" : colors.text },
                  ]}
                >
                  {goal} {t("Verses")}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.delay(120).duration(320)}
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t("This week")}
        </Text>
        <View style={styles.weekRow}>
          {week.map((day) => (
            <View key={day.key} style={styles.weekDay}>
              <View
                style={[
                  styles.weekDot,
                  {
                    backgroundColor: day.active
                      ? colors.accent
                      : colors.background,
                    borderColor: day.active ? colors.accent : colors.border,
                  },
                ]}
              >
                {day.active ? (
                  <Icon source="check" size={14} color="#fff" />
                ) : null}
              </View>
              <Text style={[styles.weekLabel, { color: colors.secondary }]}>
                {day.label}
              </Text>
            </View>
          ))}
        </View>
      </Animated.View>

      <Pressable
        onPress={startListening}
        style={[styles.primaryButton, { backgroundColor: colors.accent }]}
        accessibilityRole="button"
      >
        <Icon source="play" size={20} color="#fff" />
        <Text style={styles.primaryButtonText}>
          {t("Continue listening")}
        </Text>
      </Pressable>
    </Animated.ScrollView>
  );
};

export default DailyListening;

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 12 },
  hero: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  heroIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  heroText: {
    flex: 1,
    marginLeft: 12,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "900",
    marginTop: 2,
  },
  heroSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 16,
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  sectionSubtitle: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
  targetStepper: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  targetValue: {
    alignItems: "center",
  },
  targetValueNumber: {
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "900",
  },
  targetValueLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  goalChips: {
    gap: 8,
    marginTop: 14,
  },
  goalChip: {
    minWidth: 82,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  goalChipText: {
    fontSize: 13,
    fontWeight: "800",
  },
  weekRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  weekDay: {
    alignItems: "center",
    gap: 6,
  },
  weekDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  weekLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  primaryButton: {
    height: 54,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
});
