import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  memo,
} from "react";
import {
  AppState,
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
  TextInput,
} from "react-native";
import { LegendList } from "@legendapp/list/react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  interpolateColor,
  withTiming,
  withSpring,
  withRepeat,
  Easing,
} from "react-native-reanimated";
import { Icon } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getSurahByIndex,
  getSurahNames,
} from "../../../components/quranData";
import { useFocusEffect, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import useThemeStore from "../../../components/store/useThemeStore";
import { darkTheme, lightTheme } from "../../../components/Theme";
import { isRTL } from "../../../components/utils/rtlUtils";
import { motionEntering } from "../../../components/AnimationEngine";
import {
  LAST_PLAYED_AUDIO_KEY,
  useAudioPlayer,
} from "../../../components/AudioPlayerProvider";
import useQuranProgressStore from "../../../components/store/useQuranProgressStore";
import useDailyListeningStore from "../../../components/store/useDailyListeningStore";
import OnboardingModal from "../../../components/OnboardingModal";
import { useAppLanguageStore } from "../../../components/store/store";

const JUZ_LIST = require("../../../assets/QuranData/QuranMetaData/juz.json");
const HOME_VIEW_MODE_KEY = "home_quran_list_view_mode";

const parseLastPlayedAudio = (raw) => {
  if (!raw) return null;

  let saved;
  try {
    saved = JSON.parse(raw);
  } catch (error) {
    console.warn("Failed to parse the last played Quran audio:", error);
    return null;
  }

  const surahId = Number(saved?.surahId);
  const ayah = Number(saved?.ayah);
  const surah = getSurahByIndex(surahId);
  if (!surah || !Number.isInteger(ayah) || ayah < 1 || ayah > surah.ayas) {
    return null;
  }

  if (saved.type === "surah") {
    return { type: "surah", surahId, ayah };
  }
  if (saved.type !== "para") return null;

  const paraId = Number(saved.paraId);
  const para = JUZ_LIST.find((item) => item.juz === paraId);
  if (!para) return null;
  const beforeStart =
    surahId < para.start.surah ||
    (surahId === para.start.surah && ayah < para.start.ayah);
  const afterEnd =
    surahId > para.end.surah ||
    (surahId === para.end.surah && ayah > para.end.ayah);
  if (beforeStart || afterEnd) return null;

  return { type: "para", paraId, surahId, ayah };
};

// ─── Helpers ────────────────────────────────────────────────────────────────

const withAlpha = (color, alpha) => {
  if (!color || typeof color !== "string" || !color.startsWith("#")) {
    return `rgba(37, 135, 216, ${alpha})`;
  }
  const hex = color.replace("#", "");
  let fullHex = hex;
  if (hex.length === 3) {
    fullHex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  } else if (hex.length === 8) {
    fullHex = hex.slice(0, 6);
  }
  if (fullHex.length !== 6) return `rgba(37, 135, 216, ${alpha})`;

  const r = Number.parseInt(fullHex.slice(0, 2), 16);
  const g = Number.parseInt(fullHex.slice(2, 4), 16);
  const b = Number.parseInt(fullHex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// ─── Search Bar Component ───────────────────────────────────────────────────

const SearchBar = memo(
  ({ value, onChangeText, colors, placeholder, isRtl, t }) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
      <View
        style={[
          styles.searchContainer,
          {
            backgroundColor: colors.surface,
            borderColor: isFocused
              ? withAlpha(colors.accent, 0.55)
              : colors.border,
            flexDirection: isRtl ? "row-reverse" : "row",
          },
        ]}
      >
        <Icon
          source="magnify"
          size={22}
          color={isFocused ? colors.accent : colors.secondary}
          style={styles.searchIcon}
        />
        <TextInput
          style={[
            styles.searchInput,
            {
              color: colors.text,
              textAlign: isRtl ? "right" : "left",
              writingDirection: isRtl ? "rtl" : "ltr",
            },
          ]}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={colors.secondary}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="never"
          accessibilityLabel={placeholder}
        />
        {value.length > 0 ? (
          <Pressable
            onPress={() => onChangeText("")}
            hitSlop={12}
            style={styles.clearBtn}
            accessibilityLabel={t("Clear") || "Clear"}
            accessibilityRole="button"
          >
            <Icon source="close-circle" size={20} color={colors.secondary} />
          </Pressable>
        ) : null}
      </View>
    );
  },
);
SearchBar.displayName = "SearchBar";

const ViewModeToggleOption = memo(({ label, selected, onPress, colors }) => {
  const labelProgress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    labelProgress.value = withTiming(selected ? 1 : 0, {
      duration: 160,
      easing: Easing.out(Easing.cubic),
    });
  }, [labelProgress, selected]);

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      labelProgress.value,
      [0, 1],
      [colors.secondary, "#FFFFFF"],
    ),
  }));

  return (
    <Pressable
      onPress={onPress}
      style={styles.viewToggleOption}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
    >
      <Animated.Text style={[styles.viewToggleText, labelStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
});
ViewModeToggleOption.displayName = "ViewModeToggleOption";

const ViewModeToggle = memo(({ viewMode, onChange, colors, t }) => {
  const [toggleWidth, setToggleWidth] = useState(0);
  const indicatorProgress = useSharedValue(viewMode === "juz" ? 1 : 0);

  useEffect(() => {
    indicatorProgress.value = withSpring(viewMode === "juz" ? 1 : 0, {
      damping: 20,
      stiffness: 250,
      mass: 0.7,
    });
  }, [indicatorProgress, viewMode]);

  const indicatorStyle = useAnimatedStyle(() => {
    const optionWidth = Math.max(0, (toggleWidth - 8) / 2);
    return {
      width: optionWidth,
      transform: [{ translateX: optionWidth * indicatorProgress.value }],
    };
  });

  return (
    <View
      style={[
        styles.viewToggle,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
      onLayout={(event) => setToggleWidth(event.nativeEvent.layout.width)}
      accessibilityRole="tablist"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.viewToggleIndicator,
          { backgroundColor: colors.accent },
          indicatorStyle,
        ]}
      />
      {[
        { key: "surah", label: t("Surah view", { defaultValue: "Surah" }) },
        { key: "juz", label: t("Para view", { defaultValue: "Para" }) },
      ].map((option) => (
        <ViewModeToggleOption
          key={option.key}
          label={option.label}
          selected={viewMode === option.key}
          onPress={() => onChange(option.key)}
          colors={colors}
        />
      ))}
    </View>
  );
});
ViewModeToggle.displayName = "ViewModeToggle";

// ─── Memoized Surah Card ────────────────────────────────────────────────────

const SurahItem = memo(
  ({ surah, labels, colors, onSelect, rtl, textAlign, writingDirection }) => {
    const isMeccan = surah.type === "Meccan";
    const typeLabel = isMeccan ? labels.meccan : labels.medinan;

    const scale = useSharedValue(1);

    const animatedCardStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }));

    const handlePressIn = () => {
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(0.98, { damping: 15, stiffness: 300 });
    };

    const handlePressOut = () => {
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(1, { damping: 15, stiffness: 300 });
    };

    const handlePress = () => {
      onSelect(surah);
    };

    return (
      <Animated.View style={[styles.cardWrapper, animatedCardStyle]}>
        <Pressable
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          onPress={handlePress}
          android_ripple={{
            color: colors.ripple,
            borderless: false,
            foreground: true,
          }}
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              flexDirection: rtl ? "row-reverse" : "row",
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${surah.name}, ${surah.tname}`}
        >
          {/* Surah Main Details */}
          <View style={styles.content}>
            <Text
              style={[
                styles.arabicName,
                {
                  color: colors.text,
                  textAlign: "right",
                  writingDirection: "rtl",
                },
              ]}
              numberOfLines={1}
            >
              {surah.name}
            </Text>

            <Text
              style={[
                styles.transliterated,
                { color: colors.secondary, textAlign, writingDirection },
              ]}
              numberOfLines={1}
            >
              {surah.tname}
            </Text>

            <View
              style={[
                styles.metaRow,
                { justifyContent: rtl ? "flex-end" : "flex-start" },
              ]}
            >
              <View
                style={[
                  styles.typeChip,
                  {
                    backgroundColor: isMeccan
                      ? colors.meccanBg
                      : colors.medinanBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.typeText,
                    {
                      color: isMeccan ? colors.meccanText : colors.medinanText,
                      textAlign,
                      writingDirection,
                    },
                  ]}
                >
                  {typeLabel}
                </Text>
              </View>

              <Text
                style={[
                  styles.verseCount,
                  { color: colors.secondary, textAlign, writingDirection },
                ]}
              >
                {`${surah.ayas} ${labels.verseLabel}`}
              </Text>
            </View>
          </View>

          {/* Surah Number Badge */}
          <View
            style={[
              styles.numberBadge,
              {
                backgroundColor: colors.badgeBg,
                borderColor: colors.badgeBorder,
                marginLeft: rtl ? 6 : 0,
                marginRight: rtl ? 0 : 6,
              },
            ]}
          >
            <Text style={[styles.numberText, { color: colors.accent }]}>
              {surah.index}
            </Text>
          </View>
          {/* Chevron Indicator */}
          <View style={styles.chevronWrap}>
            <Icon
              source={rtl ? "chevron-left" : "chevron-right"}
              size={20}
              color={colors.secondary}
            />
          </View>
        </Pressable>
      </Animated.View>
    );
  },
  (prev, next) =>
    prev.surah.index === next.surah.index &&
    prev.surah.name === next.surah.name &&
    prev.surah.tname === next.surah.tname &&
    prev.surah.ayas === next.surah.ayas &&
    prev.surah.type === next.surah.type &&
    prev.labels === next.labels &&
    prev.colors === next.colors &&
    prev.onSelect === next.onSelect &&
    prev.rtl === next.rtl &&
    prev.textAlign === next.textAlign &&
    prev.writingDirection === next.writingDirection,
);
SurahItem.displayName = "SurahItem";

const JuzItem = memo(
  ({ juz, colors, onSelect, rtl, textAlign, writingDirection }) => {
    const scale = useSharedValue(1);
    const animatedCardStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }));

    return (
      <Animated.View style={[styles.cardWrapper, animatedCardStyle]}>
        <Pressable
          onPressIn={() => {
            // eslint-disable-next-line react-hooks/immutability
            scale.value = withSpring(0.98, { damping: 15, stiffness: 300 });
          }}
          onPressOut={() => {
            // eslint-disable-next-line react-hooks/immutability
            scale.value = withSpring(1, { damping: 15, stiffness: 300 });
          }}
          onPress={() => onSelect(juz)}
          android_ripple={{
            color: colors.ripple,
            borderless: false,
            foreground: true,
          }}
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              flexDirection: rtl ? "row-reverse" : "row",
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Para ${juz.juz}, ${juz.name_en}`}
        >
          <View style={styles.content}>
            <Text
              style={[
                styles.arabicName,
                {
                  color: colors.text,
                  textAlign: "right",
                  writingDirection: "rtl",
                },
              ]}
              numberOfLines={1}
            >
              {juz.name_ar}
            </Text>
            <Text
              style={[
                styles.transliterated,
                { color: colors.secondary, textAlign, writingDirection },
              ]}
              numberOfLines={1}
            >
              {juz.name_en}
            </Text>
            <Text
              style={[
                styles.verseCount,
                { color: colors.secondary, textAlign, writingDirection },
              ]}
            >
              {`${juz.start.surah}:${juz.start.ayah} – ${juz.end.surah}:${juz.end.ayah}`}
            </Text>
          </View>
          <View
            style={[
              styles.numberBadge,
              {
                backgroundColor: colors.badgeBg,
                borderColor: colors.badgeBorder,
                marginLeft: rtl ? 6 : 0,
                marginRight: rtl ? 0 : 6,
              },
            ]}
          >
            <Text style={[styles.numberText, { color: colors.accent }]}>
              {juz.juz}
            </Text>
          </View>
          <View style={styles.chevronWrap}>
            <Icon
              source={rtl ? "chevron-left" : "chevron-right"}
              size={20}
              color={colors.secondary}
            />
          </View>
        </Pressable>
      </Animated.View>
    );
  },
);
JuzItem.displayName = "JuzItem";

// ─── Empty Search State ─────────────────────────────────────────────────────

const EmptyState = memo(({ colors, onClear, t, title }) => (
  <View style={styles.emptyContainer}>
    <Icon source="magnify-remove-outline" size={48} color={colors.secondary} />
    <Text style={[styles.emptyTitle, { color: colors.text }]}>
      {title}
    </Text>
    <Text style={[styles.emptySubtitle, { color: colors.secondary }]}>
      {t("Try searching by another name or index number") ||
        "Try searching by another name or index number"}
    </Text>
    {onClear && (
      <Pressable
        onPress={onClear}
        style={[styles.clearSearchBtn, { backgroundColor: colors.badgeBg }]}
      >
        <Text style={[styles.clearSearchText, { color: colors.accent }]}>
          {t("Clear Search") || "Clear Search"}
        </Text>
      </Pressable>
    )}
  </View>
));
EmptyState.displayName = "EmptyState";

// ─── Skeleton Loading State ─────────────────────────────────────────────────

const LoadingState = memo(({ colors, rtl }) => {
  const pulse = useSharedValue(0.4);

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.9, { duration: 800, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View style={styles.loadingContainer}>
      {Array.from({ length: 8 }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.skeletonCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              flexDirection: rtl ? "row-reverse" : "row",
            },
          ]}
        >
          <Animated.View
            style={[
              styles.skeletonBadge,
              pulseStyle,
              {
                backgroundColor: colors.skeleton,
                marginLeft: rtl ? 12 : 0,
                marginRight: rtl ? 0 : 12,
              },
            ]}
          />
          <View
            style={[
              styles.skeletonBody,
              { alignItems: rtl ? "flex-end" : "flex-start" },
            ]}
          >
            <Animated.View
              style={[
                styles.skeletonLineWide,
                pulseStyle,
                { backgroundColor: colors.skeleton },
              ]}
            />
            <Animated.View
              style={[
                styles.skeletonLineNarrow,
                pulseStyle,
                { backgroundColor: colors.skeleton },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
});
LoadingState.displayName = "LoadingState";

const ReadingGoalCard = memo(({ todayCount, goalVerses, colors, isRtl, t }) => {
  const router = useRouter();
  const navigationPending = useRef(false);
  const progress = Math.min(1, todayCount / Math.max(1, goalVerses));

  useFocusEffect(
    useCallback(() => {
      navigationPending.current = false;
    }, []),
  );

  const openDailyGoal = useCallback(() => {
    if (navigationPending.current) return;
    navigationPending.current = true;
    router.navigate("/DailyListening");
  }, [router]);

  return (
    <Pressable
      onPress={openDailyGoal}
      style={[
        styles.readingGoalCard,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          flexDirection: isRtl ? "row-reverse" : "row",
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${todayCount} of ${goalVerses} ${t("Verses")}`}
    >
      <View
        style={[
          styles.readingGoalIcon,
          { backgroundColor: withAlpha(colors.accent, 0.12) },
        ]}
      >
        <Icon source="target" size={22} color={colors.accent} />
      </View>
      <View style={styles.readingGoalText}>
        <Text
          style={[
            styles.readingGoalTitle,
            { color: colors.text, textAlign: isRtl ? "right" : "left" },
          ]}
        >
          {t("Daily listening goal")}
        </Text>
        <Text
          style={[
            styles.readingGoalSubtitle,
            { color: colors.secondary, textAlign: isRtl ? "right" : "left" },
          ]}
        >
          {todayCount} / {goalVerses} {t("Verses")}
        </Text>
        <View
          style={[
            styles.readingGoalTrack,
            { backgroundColor: withAlpha(colors.accent, 0.12) },
          ]}
        >
          <View
            style={[
              styles.readingGoalFill,
              {
                width: `${progress * 100}%`,
                backgroundColor: colors.accent,
              },
            ]}
          />
        </View>
      </View>
      <Icon
        source={isRtl ? "chevron-left" : "chevron-right"}
        size={20}
        color={colors.secondary}
      />
    </Pressable>
  );
});
ReadingGoalCard.displayName = "ReadingGoalCard";

const LastPlayedCard = memo(({ lastPlayed, colors, isRtl, t }) => {
  const router = useRouter();
  const { playVerseForSurah } = useAudioPlayer();

  const playLastPlayed = useCallback(() => {
    playVerseForSurah(lastPlayed.surahId, lastPlayed.ayah)
      .then((played) => {
        if (!played) {
          console.error("Could not resume the last played Quran audio.");
        }
      })
      .catch((error) => {
        console.error("Failed to resume the last played Quran audio:", error);
      });
  }, [lastPlayed, playVerseForSurah]);

  const handleOpenAndPlay = useCallback(() => {
    const isPara = lastPlayed.type === "para";
    router.push({
      pathname: isPara ? "/ParaDetails" : "/SurahDetails",
      params: {
        surahId: String(lastPlayed.surahId),
        ayahId: String(lastPlayed.ayah),
        ...(isPara ? { paraId: String(lastPlayed.paraId) } : {}),
      },
    });
    playLastPlayed();
  }, [lastPlayed, playLastPlayed, router]);

  const para = lastPlayed.type === "para"
    ? JUZ_LIST.find((item) => item.juz === lastPlayed.paraId)
    : null;
  const surah = getSurahByIndex(lastPlayed.surahId);
  const arabicName = para?.name_ar || surah?.name;
  const englishName = para?.name_en || surah?.tname;
  const itemName = arabicName && englishName
    ? `${arabicName} — ${englishName}`
    : arabicName || englishName;
  const surahName = surah?.tname;
  const itemTypeLabel =
    lastPlayed.type === "para"
      ? `${t("Para view")} ${lastPlayed.paraId}`
      : t("Surah view");
  const locationLabel =
    lastPlayed.type === "para"
      ? `${surahName} · ${t("Ayah")} ${lastPlayed.ayah}`
      : `${t("Ayah")} ${lastPlayed.ayah}`;

  return (
    <View
      style={[
        styles.lastPlayedCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          flexDirection: isRtl ? "row-reverse" : "row",
        },
      ]}
    >
      <Pressable
        onPress={playLastPlayed}
        style={({ pressed }) => [
          styles.lastPlayedPlayButton,
          {
            backgroundColor: colors.accent,
            marginLeft: isRtl ? 12 : 0,
            marginRight: isRtl ? 0 : 12,
          },
          pressed && styles.lastPlayedPlayButtonPressed,
        ]}
        android_ripple={{ color: colors.ripple, borderless: false }}
        accessibilityRole="button"
        accessibilityLabel={`${t("Resume")} ${t("Ayah")} ${lastPlayed.ayah}`}
      >
        <Icon source="play" size={22} color="#FFFFFF" />
      </Pressable>
      <Pressable
        onPress={handleOpenAndPlay}
        style={({ pressed }) => [
          styles.lastPlayedOpen,
          { flexDirection: isRtl ? "row-reverse" : "row" },
          pressed && { opacity: 0.72 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${t("Resume")}: ${itemTypeLabel} ${itemName}, ${locationLabel}`}
      >
        <View style={styles.lastPlayedDetails}>
          <View
            style={[
              styles.lastPlayedTopline,
              { flexDirection: isRtl ? "row-reverse" : "row" },
            ]}
          >
            <Icon source="history" size={14} color={colors.accent} />
            <Text style={[styles.lastPlayedEyebrow, { color: colors.accent }]}>
              {t("Resume")}
            </Text>
            <View
              style={[
                styles.lastPlayedBadge,
                { backgroundColor: colors.badgeBg },
              ]}
            >
              <Text
                style={[styles.lastPlayedBadgeText, { color: colors.accent }]}
              >
                {itemTypeLabel}
              </Text>
            </View>
          </View>
          <View style={styles.lastPlayedTitleGroup}>
            {arabicName ? (
              <Text
                style={[
                  styles.lastPlayedArabicTitle,
                  {
                    color: colors.text,
                    textAlign: isRtl ? "right" : "left",
                    writingDirection: "rtl",
                  },
                ]}
                numberOfLines={1}
              >
                {arabicName}
              </Text>
            ) : null}
            {englishName ? (
              <Text
                style={[
                  styles.lastPlayedEnglishTitle,
                  {
                    color: colors.secondary,
                    textAlign: isRtl ? "right" : "left",
                    writingDirection: "ltr",
                  },
                ]}
                numberOfLines={1}
              >
                {englishName}
              </Text>
            ) : null}
          </View>
          <Text
            style={[
              styles.lastPlayedSubtitle,
              {
                color: colors.secondary,
                textAlign: isRtl ? "right" : "left",
                writingDirection: isRtl ? "rtl" : "ltr",
              },
            ]}
            numberOfLines={1}
          >
            {locationLabel}
          </Text>
        </View>
        <Icon
          source={isRtl ? "chevron-left" : "chevron-right"}
          size={22}
          color={colors.secondary}
        />
      </Pressable>
    </View>
  );
});
LastPlayedCard.displayName = "LastPlayedCard";

// ─── Main Home Screen ───────────────────────────────────────────────────────

const Home = () => {
  const [surahs, setSurahs] = useState([]);
  const [viewMode, setViewMode] = useState("surah");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [lastPlayed, setLastPlayed] = useState(null);
  const listRef = useRef(null);
  const scrollOffsets = useRef({ surah: 0, juz: 0 });
  const currentScrollOffset = useRef(0);
  const pendingScrollRestore = useRef(false);

  const isDarkTheme = useThemeStore((s) => s.isDarkTheme);
  const theme = isDarkTheme ? darkTheme : lightTheme;
  const appLanguage = useAppLanguageStore((state) => state.language);
  const appIsRtl = appLanguage === "pa" || appLanguage === "da";
  const goalVerses = useQuranProgressStore((state) => state.goalVerses);
  const todayCount = useDailyListeningStore((state) => state.todayCount);
  const initializeDailyListening = useDailyListeningStore(
    (state) => state.initialize,
  );
  const { t, i18n } = useTranslation();
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      initializeDailyListening(goalVerses).catch((error) =>
        console.error("Failed to initialize the daily listening goal:", error),
      );
    }, [goalVerses, initializeDailyListening]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        initializeDailyListening(goalVerses).catch((error) =>
          console.error(
            "Failed to refresh the daily listening goal:",
            error,
          ),
        );
      }
    });
    return () => subscription.remove();
  }, [goalVerses, initializeDailyListening]);

  const isRtl = true;
  const searchInputIsRtl = isRTL(i18n.language);

  const opacity = useSharedValue(0);
  const animatedContainerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    flex: 1,
  }));

  // Stable theme colors
  const colors = useMemo(() => {
    const accentColor = theme.colors.progressColor || theme.colors.primary;
    return {
      card: theme.colors.surface || theme.colors.primary,
      surface: theme.colors.surface || theme.colors.background,
      text: theme.colors.onSurface,
      secondary:
        theme.colors.onSurfaceVariant ||
        withAlpha(theme.colors.onSurface, 0.65),
      accent: accentColor,
      ripple: withAlpha(accentColor, 0.12),
      badgeBg: withAlpha(accentColor, 0.08),
      badgeBorder: withAlpha(accentColor, 0.2),
      border:
        theme.colors.outlineVariant ||
        (theme.dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"),
      skeleton: isDarkTheme ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
      meccanBg: isDarkTheme
        ? "rgba(46, 204, 113, 0.15)"
        : "rgba(46, 204, 113, 0.12)",
      meccanText: isDarkTheme ? "#2ecc71" : "#27ae60",
      medinanBg: isDarkTheme
        ? "rgba(52, 152, 219, 0.15)"
        : "rgba(52, 152, 219, 0.12)",
      medinanText: isDarkTheme ? "#3498db" : "#2980b9",
    };
  }, [theme, isDarkTheme]);

  const labels = useMemo(
    () => ({
      meccan: t("Meccan") || "مكية",
      medinan: t("Medinan") || "مدنية",
      verseLabel: t("آيات") || "آيات",
    }),
    [t],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const loadLastPlayed = async () => {
        try {
          const stored = await AsyncStorage.getItem(LAST_PLAYED_AUDIO_KEY);
          if (active) setLastPlayed(parseLastPlayedAudio(stored));
        } catch (error) {
          console.warn("Failed to load the last played Quran audio:", error);
        }
      };

      loadLastPlayed();
      return () => {
        active = false;
      };
    }, []),
  );

  // Fetch Surahs Data
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      try {
        setLoading(true);
        const data = getSurahNames();
        if (!cancelled && Array.isArray(data)) {
          setSurahs(data);
        }
        try {
          const storedMode = await AsyncStorage.getItem(HOME_VIEW_MODE_KEY);
          if (!cancelled && (storedMode === "surah" || storedMode === "juz")) {
            setViewMode(storedMode);
          }
        } catch (error) {
          console.error("Failed to load Quran list view preference:", error);
        }
      } catch (e) {
        console.error("Failed to load surah list:", e);
      } finally {
        if (!cancelled) {
          setLoading(false);
          opacity.value = withTiming(1, {
            duration: 250,
            easing: Easing.out(Easing.cubic),
          });
        }
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [opacity]);

  const handleViewModeChange = useCallback(
    (mode) => {
      if (mode === viewMode) return;
      scrollOffsets.current[viewMode] = currentScrollOffset.current;
      pendingScrollRestore.current = true;
      setViewMode(mode);
      AsyncStorage.setItem(HOME_VIEW_MODE_KEY, mode).catch((error) => {
        console.error("Failed to save Quran list view preference:", error);
      });
    },
    [viewMode],
  );

  useEffect(() => {
    const offset = scrollOffsets.current[viewMode];
    requestAnimationFrame(() => {
      listRef.current?.scrollToOffset({
        offset,
        animated: false,
      });
      currentScrollOffset.current = offset;
      pendingScrollRestore.current = false;
    });
  }, [viewMode]);

  const handleListScroll = useCallback(
    (event) => {
      if (pendingScrollRestore.current) return;
      const offset = event.nativeEvent.contentOffset.y;
      currentScrollOffset.current = offset;
      scrollOffsets.current[viewMode] = offset;
    },
    [viewMode],
  );

  // Search Filter Optimization
  const filteredItems = useMemo(() => {
    const items = viewMode === "surah" ? surahs : JUZ_LIST;
    if (!searchQuery.trim()) return items;
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const number = viewMode === "surah" ? item.index : item.juz;
      const names =
        viewMode === "surah"
          ? [item.name, item.tname]
          : [item.name_en, item.name_ar];
      return (
        String(number) === q ||
        names.some((name) => name && name.toLowerCase().includes(q))
      );
    });
  }, [surahs, searchQuery, viewMode]);

  // Single Stable Navigation Handler
  const handleSelectSurah = useCallback(
    (surah) => {
      router.navigate({
        pathname: "/SurahDetails",
        params: {
          surahId: String(surah.index),
          surahName: surah.name,
          surahTname: surah.tname,
          surahType: surah.type,
          verseCount: String(surah.ayas),
        },
      });
    },
    [router],
  );

  const handleSelectJuz = useCallback(
    (juz) => {
      router.push({
        pathname: "/ParaDetails",
        params: {
          paraId: String(juz.juz),
        },
      });
    },
    [router],
  );

  const handleBookmarks = useCallback(() => {
    router.push("/Bookmarks");
  }, [router]);

  const renderItem = useCallback(
    ({ item }) =>
      viewMode === "surah" ? (
        <SurahItem
          surah={item}
          labels={labels}
          colors={colors}
          onSelect={handleSelectSurah}
          rtl={isRtl}
          textAlign={isRtl ? "right" : "left"}
          writingDirection={isRtl ? "rtl" : "ltr"}
        />
      ) : (
        <JuzItem
          juz={item}
          colors={colors}
          onSelect={handleSelectJuz}
          rtl={isRtl}
          textAlign={isRtl ? "right" : "left"}
          writingDirection={isRtl ? "rtl" : "ltr"}
        />
      ),
    [viewMode, labels, colors, handleSelectSurah, handleSelectJuz, isRtl],
  );

  const keyExtractor = useCallback(
    (item) => String(viewMode === "surah" ? item.index : item.juz),
    [viewMode],
  );

  const ListHeader = useMemo(
    () => (
      <View style={styles.headerContainer}>
        <ReadingGoalCard
          todayCount={todayCount}
          goalVerses={goalVerses}
          colors={colors}
          isRtl={appIsRtl}
          t={t}
        />
        {lastPlayed ? (
          <LastPlayedCard
            lastPlayed={lastPlayed}
            colors={colors}
            isRtl={isRtl}
            t={t}
          />
        ) : null}
        <ViewModeToggle
          viewMode={viewMode}
          onChange={handleViewModeChange}
          colors={colors}
          t={t}
        />
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          colors={colors}
          placeholder={
            viewMode === "surah"
              ? t("Search Surahs...") || "Search Surahs..."
              : t("Search Paras...") || "Search Paras..."
          }
          isRtl={searchInputIsRtl}
          t={t}
        />
      </View>
    ),
    [
      colors,
      appIsRtl,
      goalVerses,
      handleViewModeChange,
      isRtl,
      lastPlayed,
      searchInputIsRtl,
      searchQuery,
      t,
      todayCount,
      viewMode,
    ],
  );

  if (loading) {
    return (
      <Animated.View
        entering={motionEntering("fade", 0)}
        style={[styles.container, { backgroundColor: theme.colors.background }]}
      >
        <LoadingState colors={colors} rtl={isRtl} />
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={motionEntering("fadeUp", 0)}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <OnboardingModal />
      <Animated.View
        style={animatedContainerStyle}
      >
        <LegendList
          ref={listRef}
          data={filteredItems}
          extraData={`${isDarkTheme ? "dark" : "light"}-${viewMode}`}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemType={() => viewMode}
          estimatedItemSize={100}
          drawDistance={300}
          recycleItems
          ListHeaderComponent={ListHeader}
          ListEmptyComponent={
            <EmptyState
              colors={colors}
              onClear={searchQuery ? () => setSearchQuery("") : null}
              t={t}
              title={
                viewMode === "surah"
                  ? t("No Surahs Found") || "No Surahs Found"
                  : t("No Paras Found") || "No Paras Found"
              }
            />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onScroll={handleListScroll}
          scrollEventThrottle={16}
        />
      </Animated.View>

      {/* Floating Bookmarks Action Button */}
      <Pressable
        style={({ pressed }) => [
          styles.fab,
          styles.fabLtr,
          { backgroundColor: colors.accent },
          pressed && { opacity: 0.9, transform: [{ scale: 0.92 }] },
        ]}
        onPress={handleBookmarks}
        accessibilityRole="button"
        accessibilityLabel={t("Bookmarks") || "Bookmarks"}
      >
        <Icon source="bookmark" size={24} color="#FFFFFF" />
      </Pressable>
    </Animated.View>
  );
};

export default Home;

// ─── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 100,
  },

  // Header & Search
  headerContainer: {
    marginBottom: 14,
    paddingTop: 4,
  },
  readingGoalCard: {
    alignItems: "center",
    minHeight: 72,
    padding: 10,
    marginBottom: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  readingGoalIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  readingGoalText: {
    flex: 1,
    marginHorizontal: 10,
  },
  readingGoalTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  readingGoalSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  readingGoalTrack: {
    height: 5,
    borderRadius: 999,
    marginTop: 7,
    overflow: "hidden",
  },
  readingGoalFill: {
    height: "100%",
    borderRadius: 999,
  },
  lastPlayedCard: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 78,
    padding: 10,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  lastPlayedPlayButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  lastPlayedPlayButtonPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.94 }],
  },
  lastPlayedDetails: {
    flex: 1,
    minWidth: 0,
  },
  lastPlayedOpen: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 58,
    borderRadius: 12,
    gap: 6,
  },
  lastPlayedTopline: {
    alignItems: "center",
    gap: 5,
    marginBottom: 3,
  },
  lastPlayedEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  lastPlayedBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    marginHorizontal: 3,
  },
  lastPlayedBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  lastPlayedTitleGroup: {
    minWidth: 0,
  },
  lastPlayedArabicTitle: {
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 18,
  },
  lastPlayedEnglishTitle: {
    fontSize: 11,
    fontWeight: "600",
    lineHeight: 14,
    marginTop: 1,
  },
  lastPlayedSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  viewToggle: {
    flexDirection: "row",
    padding: 4,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  viewToggleIndicator: {
    position: "absolute",
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: 11,
  },
  viewToggleOption: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  viewToggleText: {
    fontSize: 14,
    fontWeight: "700",
  },
  headerTitleRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "700",
    fontFamily: Platform.select({
      ios: "System",
      android: "sans-serif-medium",
    }),
  },
  surahCountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  surahCountText: {
    fontSize: 12,
    fontWeight: "700",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 52,
    borderRadius: 18,
    borderWidth: 1.5,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: { elevation: 3 },
    }),
  },
  searchIcon: {
    marginTop: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 16.5,
    height: "100%",
    paddingVertical: 0,
    letterSpacing: 0.15,
  },
  clearBtn: {
    padding: 4,
  },

  // Surah Card
  cardWrapper: {
    marginBottom: 10,
    borderRadius: 16,
  },
  card: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 82,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },

  // Number Badge (Right Side)
  numberBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 6,
  },
  numberText: {
    fontSize: 14,
    fontWeight: "800",
  },

  // Surah Details Content
  content: {
    flex: 1,
    justifyContent: "center",
  },
  arabicName: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 28,
    fontFamily: "KFGQPC Uthmanic Script HAFS Regular",
    textAlign: "right",
    writingDirection: "rtl",
    marginBottom: 1,
  },
  transliterated: {
    fontSize: 13,
    fontWeight: "500",
    marginBottom: 6,
    letterSpacing: 0.1,
    textAlign: "right",
    writingDirection: "rtl",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  typeChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  verseCount: {
    fontSize: 12,
    fontWeight: "500",
  },

  // Left Chevron
  chevronWrap: {
    paddingLeft: 4,
  },

  // Floating Action Button
  fab: {
    position: "absolute",
    bottom: 28,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  fabLtr: {
    right: 20,
  },
  fabRtl: {
    left: 20,
  },

  // Empty Search View
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 16,
  },
  clearSearchBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  clearSearchText: {
    fontSize: 13,
    fontWeight: "600",
  },

  // Skeleton Loader
  skeletonCard: {
    alignItems: "center",
    marginBottom: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 82,
    borderRadius: 16,
    borderWidth: 1,
  },
  skeletonBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  skeletonBody: {
    flex: 1,
    justifyContent: "center",
    alignItems: "flex-end",
    gap: 8,
  },
  skeletonLineWide: {
    height: 16,
    width: "65%",
    borderRadius: 6,
  },
  skeletonLineNarrow: {
    height: 11,
    width: "40%",
    borderRadius: 4,
  },
});
