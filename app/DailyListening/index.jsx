import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AppState,
  ActivityIndicator,
  FlatList,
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
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import useQuranProgressStore from "../../components/store/useQuranProgressStore";
import useDailyListeningStore from "../../components/store/useDailyListeningStore";
import {
  getDateKey,
  getDateKeysForWeek,
  isGoalComplete,
} from "../../components/dailyListeningUtils";

const GOALS = [1, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100];
const ACHIEVEMENT_MILESTONES = [
  { goalCount: 1, title: "First goal completed" },
  { goalCount: 7, title: "7 completed days" },
  { goalCount: 30, title: "30 completed days" },
  { goalCount: 100, title: "100 completed days" },
];

const formatDate = (dateKey, locale) =>
  new Date(`${dateKey}T12:00:00`).toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const getDateParts = (dateKey, locale) => {
  const date = new Date(`${dateKey}T12:00:00`);
  return {
    day: date.toLocaleDateString(locale, { day: "2-digit" }),
    month: date.toLocaleDateString(locale, { month: "short" }),
  };
};

const DailyListening = () => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showHistory, setShowHistory] = useState(false);
  const goalVerses = useQuranProgressStore((state) => state.goalVerses);
  const setGoalVerses = useQuranProgressStore((state) => state.setGoalVerses);
  const lastSurah = useQuranProgressStore((state) => state.lastSurah);
  const lastAyah = useQuranProgressStore((state) => state.lastAyah);

  const todayCount = useDailyListeningStore((state) => state.todayCount);
  const weekRecords = useDailyListeningStore((state) => state.weekRecords);
  const history = useDailyListeningStore((state) => state.history);
  const hasMoreHistory = useDailyListeningStore(
    (state) => state.hasMoreHistory,
  );
  const stats = useDailyListeningStore((state) => state.stats);
  const initialized = useDailyListeningStore((state) => state.initialized);
  const isLoading = useDailyListeningStore((state) => state.isLoading);
  const error = useDailyListeningStore((state) => state.error);
  const initialize = useDailyListeningStore((state) => state.initialize);
  const loadMoreHistory = useDailyListeningStore(
    (state) => state.loadMoreHistory,
  );

  useFocusEffect(
    useCallback(() => {
      initialize(goalVerses).catch(() => {});
    }, [goalVerses, initialize]),
  );

  const colors = useMemo(
    () => ({
      accent: theme.colors.progressColor || theme.colors.primary,
      text: theme.colors.onSurface,
      secondary: theme.colors.onSurfaceVariant || theme.colors.onSurface,
      surface: theme.colors.surface,
      border: theme.colors.outlineVariant,
      background: theme.colors.background,
      error: theme.colors.error,
      accentOn: theme.dark ? "#081725" : "#ffffff",
      accentOnMuted: theme.dark
        ? "rgba(8, 23, 37, 0.72)"
        : "rgba(255, 255, 255, 0.78)",
    }),
    [theme],
  );

  const week = useMemo(() => {
    const recordsByDay = new Map(weekRecords.map((record) => [record.day, record]));
    const today = getDateKey();
    return getDateKeysForWeek().map((key) => {
      const record = recordsByDay.get(key);
      const isToday = key === today;
      const verseCount = isToday ? todayCount : record?.verseCount || 0;
      const goalTarget = isToday ? goalVerses : record?.goalTarget || goalVerses;
      const completed = isToday
        ? isGoalComplete(todayCount, goalVerses)
        : record?.completed || false;
      return {
        key,
        dateNumber: key.slice(-2),
        label: new Date(`${key}T12:00:00`).toLocaleDateString(i18n.language, {
          weekday: "short",
        }),
        verseCount,
        goalTarget,
        completed,
        isToday,
      };
    });
  }, [
    goalVerses,
    i18n.language,
    todayCount,
    weekRecords,
  ]);

  const progress = Math.min(1, todayCount / Math.max(1, goalVerses));
  const completed = isGoalComplete(todayCount, goalVerses);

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

  const retryInitialization = useCallback(() => {
    initialize(goalVerses).catch(() => {});
  }, [goalVerses, initialize]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") retryInitialization();
    });
    return () => subscription.remove();
  }, [retryInitialization]);

  const renderHistoryItem = useCallback(
    ({ item }) => {
      const dateParts = getDateParts(item.day, i18n.language);
      const itemProgress = Math.min(
        100,
        (item.verseCount / Math.max(1, item.goalTarget)) * 100,
      );
      return (
        <View
          style={[
            styles.historyRow,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.historyDateBadge,
              { backgroundColor: `${colors.accent}12` },
            ]}
          >
            <Text style={[styles.historyDateDay, { color: colors.accent }]}>
              {dateParts.day}
            </Text>
            <Text style={[styles.historyDateMonth, { color: colors.secondary }]}>
              {dateParts.month}
            </Text>
          </View>
          <View style={styles.historyDate}>
            <View style={styles.historyRowTop}>
              <Text
                style={[styles.historyDateTitle, { color: colors.text }]}
                numberOfLines={1}
              >
                {formatDate(item.day, i18n.language)}
              </Text>
              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor: item.completed
                      ? `${colors.accent}12`
                      : colors.background,
                  },
                ]}
              >
                <Icon
                  source={item.completed ? "check-circle" : "progress-clock"}
                  size={14}
                  color={item.completed ? colors.accent : colors.secondary}
                />
                <Text
                  style={[
                    styles.statusText,
                    { color: item.completed ? colors.accent : colors.secondary },
                  ]}
                >
                  {item.completed ? t("Goal completed") : t("In progress")}
                </Text>
              </View>
            </View>
            <View style={styles.historyProgressRow}>
              <Text style={[styles.historyProgress, { color: colors.secondary }]}>
                {item.verseCount} / {item.goalTarget} {t("Verses")}
              </Text>
              <Text style={[styles.historyPercent, { color: colors.secondary }]}>
                {Math.round(itemProgress)}%
              </Text>
            </View>
            <View
              style={[
                styles.historyProgressTrack,
                { backgroundColor: `${colors.accent}16` },
              ]}
            >
              <View
                style={[
                  styles.historyProgressFill,
                  {
                    width: `${itemProgress}%`,
                    backgroundColor: colors.accent,
                  },
                ]}
              />
            </View>
          </View>
        </View>
      );
    },
    [colors, i18n.language, t],
  );

  const historyHeader = (
    <View style={styles.historyHeaderContent}>
      <View style={[styles.lifetimeCard, { backgroundColor: colors.accent }]}>
        <View style={styles.lifetimeTop}>
          <View>
            <Text
              style={[
                styles.lifetimeEyebrow,
                { color: colors.accentOnMuted },
              ]}
            >
              {t("All-time progress")}
            </Text>
            <Text
              style={[styles.lifetimeValue, { color: colors.accentOn }]}
            >
              {stats.completedGoals}
            </Text>
            <Text
              style={[styles.lifetimeLabel, { color: colors.accentOnMuted }]}
            >
              {t("Completed goals")}
            </Text>
          </View>
          <View
            style={[
              styles.lifetimeIcon,
              { backgroundColor: `${colors.accentOn}20` },
            ]}
          >
            <Icon source="trophy" size={27} color={colors.accentOn} />
          </View>
        </View>
        <View
          style={[
            styles.lifetimeDivider,
            { backgroundColor: `${colors.accentOn}35` },
          ]}
        />
        <View style={styles.lifetimeMetrics}>
          <View style={styles.lifetimeMetric}>
            <Icon source="headphones" size={17} color={colors.accentOn} />
            <Text
              style={[styles.lifetimeMetricValue, { color: colors.accentOn }]}
            >
              {stats.totalVerses}
            </Text>
            <Text
              style={[
                styles.lifetimeMetricLabel,
                { color: colors.accentOnMuted },
              ]}
            >
              {t("Verses listened")}
            </Text>
          </View>
          <View
            style={[
              styles.lifetimeMetricDivider,
              { backgroundColor: `${colors.accentOn}35` },
            ]}
          />
          <View style={styles.lifetimeMetric}>
            <Icon source="fire" size={17} color={colors.accentOn} />
            <Text
              style={[styles.lifetimeMetricValue, { color: colors.accentOn }]}
            >
              {stats.currentStreak} / {stats.longestStreak}
            </Text>
            <Text
              style={[
                styles.lifetimeMetricLabel,
                { color: colors.accentOnMuted },
              ]}
            >
              {t("Current / best streak")}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.achievementHeader}>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t("Achievements")}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: colors.secondary }]}>
            {t("Milestones earned through completed daily goals")}
          </Text>
        </View>
        <Icon source="medal-outline" size={22} color={colors.accent} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.achievementRail}
      >
        {ACHIEVEMENT_MILESTONES.map((achievement) => {
          const earned = stats.completedGoals >= achievement.goalCount;
          return (
            <View
              key={achievement.goalCount}
              style={[
                styles.achievementCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: earned ? colors.accent : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.achievementIcon,
                  {
                    backgroundColor: earned
                      ? `${colors.accent}16`
                      : colors.background,
                  },
                ]}
              >
                <Icon
                  source={earned ? "trophy" : "trophy-outline"}
                  size={20}
                  color={earned ? colors.accent : colors.secondary}
                />
              </View>
              <Text
                style={[
                  styles.achievementCount,
                  { color: earned ? colors.accent : colors.secondary },
                ]}
              >
                {achievement.goalCount}
              </Text>
              <Text
                style={[
                  styles.achievementText,
                  { color: earned ? colors.text : colors.secondary },
                ]}
                numberOfLines={2}
              >
                {t(achievement.title)}
              </Text>
              {earned ? (
                <Icon
                  source="check-circle"
                  size={15}
                  color={colors.accent}
                  style={styles.achievementCheck}
                />
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.historySectionHeader}>
        <View>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t("Daily history")}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: colors.secondary }]}>
            {t("Your listening progress, day by day")}
          </Text>
        </View>
        <Icon source="calendar-month-outline" size={21} color={colors.accent} />
      </View>
    </View>
  );

  if (showHistory) {
    return (
      <View
        style={[styles.historyScreen, { backgroundColor: colors.background }]}
      >
        <View style={[styles.historyTopBar, { paddingTop: insets.top + 8 }]}>
          <Pressable
            onPress={() => setShowHistory(false)}
            style={[
              styles.backButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: StyleSheet.hairlineWidth,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t("Back to daily goal")}
          >
            <Icon source="arrow-left" size={22} color={colors.text} />
          </Pressable>
          <View style={styles.historyTitleCopy}>
            <Text style={[styles.historyTitle, { color: colors.text }]}>
              {t("Listening history")}
            </Text>
            <Text style={[styles.historySubtitle, { color: colors.secondary }]}>
              {t("Your all-time listening journey")}
            </Text>
          </View>
          <View
            style={[
              styles.backButton,
              { backgroundColor: colors.surface, opacity: 0 },
            ]}
          />
        </View>

        {error ? (
          <Pressable
            onPress={retryInitialization}
            style={[
              styles.errorCard,
              {
                borderColor: `${colors.error}55`,
                backgroundColor: `${colors.error}10`,
              },
            ]}
            accessibilityRole="button"
          >
            <Text style={[styles.errorText, { color: colors.text }]}>
              {t("Could not load listening history. Tap to retry.")}
            </Text>
          </Pressable>
        ) : null}

        {!initialized && isLoading ? (
          <ActivityIndicator
            style={styles.loading}
            size="large"
            color={colors.accent}
          />
        ) : (
          <FlatList
            data={history}
            keyExtractor={(item) => item.day}
            renderItem={renderHistoryItem}
            ListHeaderComponent={historyHeader}
            ListEmptyComponent={
              <View
                style={[
                  styles.emptyHistoryCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.emptyHistoryIcon,
                    { backgroundColor: `${colors.accent}14` },
                  ]}
                >
                  <Icon
                    source="headphones"
                    size={24}
                    color={colors.accent}
                  />
                </View>
                <Text style={[styles.emptyHistoryTitle, { color: colors.text }]}>
                  {t("No listening history yet")}
                </Text>
                <Text
                  style={[
                    styles.emptyHistoryDescription,
                    { color: colors.secondary },
                  ]}
                >
                  {t("Complete a verse to start tracking")}
                </Text>
              </View>
            }
            ListFooterComponent={
              isLoading ? (
                <ActivityIndicator
                  style={styles.loading}
                  color={colors.accent}
                />
              ) : hasMoreHistory ? (
                <Pressable
                  onPress={() => loadMoreHistory().catch(() => {})}
                  style={[
                    styles.loadMoreButton,
                    { borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.loadMoreText, { color: colors.accent }]}>
                    {t("Load more")}
                  </Text>
                </Pressable>
              ) : null
            }
            contentContainerStyle={[
              styles.historyList,
              { paddingBottom: insets.bottom + 24 },
            ]}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    );
  }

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
      <View style={styles.pageHeader}>
        <View style={styles.pageTitleCopy}>
          <Text style={[styles.pageTitle, { color: colors.text }]}>
            {t("Daily listening goal")}
          </Text>
          <Text style={[styles.pageSubtitle, { color: colors.secondary }]}>
            {t("Build a steady listening habit")}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowHistory(true)}
          style={[
            styles.historyButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          accessibilityRole="button"
        >
          <Icon source="history" size={18} color={colors.accent} />
          <Text style={[styles.historyButtonText, { color: colors.accent }]}>
            {t("History")}
          </Text>
        </Pressable>
      </View>

      {error ? (
        <Pressable
          onPress={retryInitialization}
          style={[
            styles.errorCard,
            {
              borderColor: `${colors.error}55`,
              backgroundColor: `${colors.error}10`,
            },
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.errorText, { color: colors.text }]}>
            {t("Could not load listening history. Tap to retry.")}
          </Text>
        </Pressable>
      ) : null}

      {!initialized && isLoading ? (
        <ActivityIndicator
          style={styles.loading}
          size="large"
          color={colors.accent}
        />
      ) : null}

      <Animated.View
        entering={FadeInDown.duration(320)}
        style={[
          styles.hero,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.accent,
          },
        ]}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroText}>
            <Text style={[styles.eyebrow, { color: colors.accent }]}>
              {t("Today")}
            </Text>
            <View style={styles.heroCountLine}>
              <Text style={[styles.heroTitle, { color: colors.text }]}>
                {todayCount}
              </Text>
              <Text style={[styles.heroGoal, { color: colors.secondary }]}>
                / {goalVerses}
              </Text>
            </View>
            <Text style={[styles.heroSubtitle, { color: colors.secondary }]}>
              {completed
                ? t("Goal completed")
                : t("completed verses listened")}
            </Text>
          </View>
          <View
            style={[
              styles.heroProgressBadge,
              {
                backgroundColor: `${colors.accent}12`,
                borderColor: `${colors.accent}30`,
              },
            ]}
          >
            <Icon
              source={completed ? "check-decagram" : "headphones"}
              size={25}
              color={colors.accent}
            />
            <Text style={[styles.heroPercent, { color: colors.accent }]}>
              {Math.round(progress * 100)}%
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
        <View style={styles.weekGrid}>
          {week.map((day) => (
            <View
              key={day.key}
              style={[
                styles.weekDay,
                {
                  backgroundColor: day.completed
                    ? `${colors.accent}0D`
                    : colors.background,
                  borderColor: day.isToday ? colors.accent : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.weekLabel,
                  { color: day.isToday ? colors.accent : colors.secondary },
                ]}
              >
                {day.label}
              </Text>
              <View
                style={[
                  styles.weekDot,
                  {
                    backgroundColor: day.completed
                      ? colors.accent
                      : colors.background,
                    borderColor: day.completed
                      ? colors.accent
                      : day.isToday
                        ? colors.accent
                        : colors.border,
                  },
                ]}
              >
                {day.completed ? (
                  <Icon source="check" size={14} color="#fff" />
                ) : null}
              </View>
              <Text
                style={[
                  styles.weekDate,
                  { color: day.isToday ? colors.accent : colors.secondary },
                ]}
              >
                {day.dateNumber}
              </Text>
              <Text style={[styles.weekCount, { color: colors.secondary }]}>
                {day.verseCount}/{day.goalTarget}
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
  content: { padding: 18, gap: 14 },
  pageHeader: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  pageTitleCopy: { flex: 1, gap: 3 },
  pageSubtitle: { fontSize: 12, lineHeight: 17 },
  pageTitle: { fontSize: 21, fontWeight: "800", flex: 1 },
  historyButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
  },
  historyButtonText: { fontSize: 13, fontWeight: "700" },
  hero: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 19,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 2,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  heroText: { flex: 1 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  heroCountLine: { flexDirection: "row", alignItems: "baseline", marginTop: 2 },
  heroTitle: { fontSize: 48, lineHeight: 54, fontWeight: "800" },
  heroGoal: { fontSize: 20, fontWeight: "600", marginLeft: 6 },
  heroSubtitle: { fontSize: 13, fontWeight: "600", marginTop: 1 },
  heroProgressBadge: {
    width: 72,
    height: 72,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  heroPercent: { fontSize: 12, fontWeight: "800" },
  progressTrack: {
    height: 9,
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 18,
  },
  progressFill: { height: "100%", borderRadius: 999 },
  card: {
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 17,
    shadowColor: "#000",
    shadowOpacity: 0.035,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", letterSpacing: 0.1 },
  sectionSubtitle: { fontSize: 12, lineHeight: 18, marginTop: 4 },
  targetStepper: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 15,
  },
  stepperButton: {
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  targetValue: { alignItems: "center" },
  targetValueNumber: { fontSize: 30, lineHeight: 35, fontWeight: "800" },
  targetValueLabel: { fontSize: 11, fontWeight: "600" },
  goalChips: { gap: 8, marginTop: 13, paddingRight: 4 },
  goalChip: {
    minWidth: 80,
    height: 41,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  goalChipText: { fontSize: 12, fontWeight: "700" },
  weekGrid: {
    flexDirection: "row",
    gap: 5,
    marginTop: 15,
  },
  weekDay: {
    flex: 1,
    minWidth: 0,
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingVertical: 8,
  },
  weekDot: {
    width: 27,
    height: 27,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  weekLabel: { fontSize: 10, fontWeight: "700" },
  weekDate: { fontSize: 11, fontWeight: "800" },
  weekCount: { fontSize: 9, fontWeight: "600" },
  primaryButton: {
    height: 56,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.13,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  primaryButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  historyScreen: { flex: 1 },
  historyTopBar: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 8,
  },
  backButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
  },
  historyTitleCopy: { flex: 1, alignItems: "center", gap: 2 },
  historyTitle: { fontSize: 18, fontWeight: "800" },
  historySubtitle: { fontSize: 11, fontWeight: "500" },
  historyList: { paddingHorizontal: 17, gap: 10 },
  historyHeaderContent: { gap: 19, paddingBottom: 8 },
  lifetimeCard: {
    borderRadius: 24,
    padding: 19,
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  lifetimeTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  lifetimeEyebrow: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  lifetimeValue: { fontSize: 43, lineHeight: 49, fontWeight: "800", marginTop: 4 },
  lifetimeLabel: { color: "rgba(255,255,255,0.9)", fontSize: 13 },
  lifetimeIcon: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  lifetimeDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.25)",
    marginVertical: 15,
  },
  lifetimeMetrics: { flexDirection: "row", alignItems: "center" },
  lifetimeMetric: { flex: 1, alignItems: "center", gap: 3 },
  lifetimeMetricValue: { color: "#fff", fontSize: 17, fontWeight: "800" },
  lifetimeMetricLabel: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
  },
  lifetimeMetricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 42,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  achievementHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  achievementRail: { gap: 10, paddingRight: 4 },
  achievementCard: {
    width: 142,
    minHeight: 142,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  achievementIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  achievementCount: { fontSize: 18, fontWeight: "800", marginTop: 9 },
  achievementText: { fontSize: 11, fontWeight: "700", marginTop: 2 },
  achievementCheck: { position: "absolute", top: 12, right: 12 },
  historySectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyRow: {
    minHeight: 83,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 17,
    padding: 11,
    shadowColor: "#000",
    shadowOpacity: 0.025,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  historyDateBadge: {
    width: 47,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  historyDateDay: { fontSize: 18, fontWeight: "800" },
  historyDateMonth: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
  historyDate: { flex: 1, gap: 7 },
  historyRowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  historyDateTitle: { fontSize: 13, fontWeight: "800" },
  historyProgress: { fontSize: 12, fontWeight: "600" },
  historyProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  historyPercent: { fontSize: 11, fontWeight: "700" },
  historyProgressTrack: { height: 5, borderRadius: 5, overflow: "hidden" },
  historyProgressFill: { height: "100%", borderRadius: 5 },
  statusPill: {
    minHeight: 25,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 20,
    paddingHorizontal: 7,
  },
  statusText: { fontSize: 9, fontWeight: "800" },
  emptyHistoryCard: {
    alignItems: "center",
    padding: 24,
    marginTop: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
  },
  emptyHistoryIcon: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  emptyHistoryTitle: {
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 13,
  },
  emptyHistoryDescription: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 5,
  },
  loadMoreButton: {
    alignSelf: "center",
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 20,
    borderWidth: 1,
    borderRadius: 12,
    marginVertical: 8,
  },
  loadMoreText: { fontSize: 13, fontWeight: "800" },
  loading: { marginVertical: 16 },
  errorCard: {
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
  },
  errorText: { fontSize: 13, fontWeight: "700" },
});
