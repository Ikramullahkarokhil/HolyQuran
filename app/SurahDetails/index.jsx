import React, {
  useMemo,
  useCallback,
  useRef,
  useState,
  useEffect,
  memo,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  Share,
  Pressable,
  Platform,
  StatusBar,
  AppState,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  Easing,
  runOnJS,
  FadeIn,
  FadeOut,
  FadeInDown,
  FadeOutUp,
  interpolate,
  Extrapolation,
  useAnimatedReaction,
  cancelAnimation,
} from "react-native-reanimated";
import { motionEntering } from "../../components/AnimationEngine";
import { AnimatedLegendList } from "@legendapp/list/reanimated";
import {
  getArabicVersesForSurah,
  getQuranVerses,
  getSurahNames,
  getSurahByIndex,
} from "../../components/quranData";
import {
  Directions,
  FlingGestureHandler,
  State,
  GestureHandlerRootView,
  Gesture,
  GestureDetector,
} from "react-native-gesture-handler";
import {
  getTajweedAnnotationsForAyah,
  getTajweedStyleForRule,
} from "../../components/tajweedData";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useQuranTranslationStore,
  useAppLanguageStore,
} from "../../components/store/store";
import {
  useLocalSearchParams,
  useFocusEffect,
  useNavigation,
  useRouter,
} from "expo-router";
import { ActivityIndicator, Icon, Menu, useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FloatingLanguagePickerModal from "../../components/FloatingLanguagePickerModal";
import GeneralModal from "../../components/GeneralModal";
import { useAppAlert } from "../../components/AppAlertProvider";
import {
  prepareDownloadNotification,
  updateDownloadNotification,
} from "../../components/downloadNotification";
import { getPashtoTafseerForSurah } from "../../components/tafseerData";
import { isRTL } from "../../components/utils/rtlUtils";
import {
  VerseItem,
  SurahAudioToolbar,
  getDownloadedAyahIds,
  SURAH_DOWNLOAD_CONCURRENCY,
} from "../../components/QuranVerseItem";
import {
  LAST_PLAYED_AUDIO_KEY,
  useAudioPlayer,
} from "../../components/AudioPlayerProvider";
import useReadingPreferencesStore from "../../components/store/useReadingPreferencesStore";
import useQuranProgressStore from "../../components/store/useQuranProgressStore";
import QuranReaderSettingsModal from "../../components/QuranReaderSettingsModal";

// ─── Utils ──────────────────────────────────────────────────────────────────

const withAlpha = (color, alpha) => {
  "worklet";
  if (!color || typeof color !== "string") {
    return `rgba(37, 135, 216, ${alpha})`;
  }
  if (color.startsWith("#")) {
    const raw = color.replace("#", "");
    const normalized =
      raw.length === 3
        ? raw
            .split("")
            .map((c) => c + c)
            .join("")
        : raw;
    if (normalized.length !== 6) return `rgba(37, 135, 216, ${alpha})`;
    const r = Number.parseInt(normalized.slice(0, 2), 16);
    const g = Number.parseInt(normalized.slice(2, 4), 16);
    const b = Number.parseInt(normalized.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(37, 135, 216, ${alpha})`;
};

const safeHaptic = (fn) => {
  try {
    const result = fn();
    if (result && typeof result.catch === "function") result.catch(() => {});
  } catch {
    // no-op
  }
};

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const s = Math.floor(seconds % 60);
  const m = Math.floor(seconds / 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
};

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const SURAH_LIST = getSurahNames();
const PARA_LIST = require("../../assets/QuranData/QuranMetaData/juz.json");
const getTranslationData = (language) => getQuranVerses(language);
const compareReference = (verse, reference) =>
  verse.surah - reference.surah || verse.ayah - reference.ayah;

const HEADER_EXPANDED = 56;
const AUDIO_FOCUS_VIEW_POSITION = 0.55;

const ENTER_SPRING = { damping: 22, stiffness: 180, mass: 0.9 };
const COMPACT_SPRING = { damping: 26, stiffness: 240, mass: 0.75 };
const PRESS_SPRING_IN = { damping: 18, stiffness: 420, mass: 0.45 };
const PRESS_SPRING_OUT = { damping: 16, stiffness: 300, mass: 0.5 };

// ─── Mini action pill ───────────────────────────────────────────────────────

const MiniPill = memo(
  ({
    onPress,
    icon,
    label,
    disabled = false,
    filled = false,
    active = false,
    haptic = true,
    accessibilityLabel,
    colors,
    rtl,
    size = 40,
  }) => {
    const scale = useSharedValue(1);

    const pressStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }));

    const handlePressIn = useCallback(() => {
      cancelAnimation(scale);
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(0.88, PRESS_SPRING_IN);
    }, [scale]);

    const handlePressOut = useCallback(() => {
      cancelAnimation(scale);
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(1, PRESS_SPRING_OUT);
    }, [scale]);

    const handlePress = useCallback(() => {
      if (disabled) return;
      if (haptic) {
        safeHaptic(() =>
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
        );
      }
      onPress?.();
    }, [disabled, haptic, onPress]);

    const hasLabel = Boolean(label);
    const pillWidth = hasLabel ? Math.max(size + 22, 94) : size;
    const iconColor = filled ? "#fff" : rtl ? colors.accent : colors.text;

    return (
      <Animated.View style={pressStyle}>
        <Pressable
          onPress={handlePress}
          disabled={disabled}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled: disabled || active }}
          style={({ pressed }) => [
            styles.miniPill,
            {
              width: pillWidth,
              height: size,
              borderRadius: hasLabel ? 18 : size / 2,
              backgroundColor: filled ? colors.accent : colors.surface,
              borderColor: filled ? colors.accent : colors.border,
              shadowColor: filled ? colors.accent : colors.shadow,
              paddingHorizontal: hasLabel ? 12 : 0,
            },
            active &&
              !filled && { backgroundColor: withAlpha(colors.accent, 0.16) },
            pressed && { opacity: filled ? 0.88 : 0.78 },
            disabled && { opacity: 0.32 },
          ]}
        >
          <View
            style={[
              styles.miniPillContent,
              { flexDirection: hasLabel ? "row" : "column" },
            ]}
          >
            <Icon source={icon} size={size >= 40 ? 18 : 16} color={iconColor} />
          </View>
        </Pressable>
      </Animated.View>
    );
  },
);
MiniPill.displayName = "MiniPill";

// ─── Interactive Seek bar ──────────────────────────────────────────────────

const SeekBar = memo(({ progress, onSeek, colors, disabled }) => {
  const trackWidth = useSharedValue(1);
  const fill = useSharedValue(progress);

  useEffect(() => {
    fill.value = withTiming(Math.min(1, Math.max(0, progress)), {
      duration: 90,
    });
  }, [fill, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${fill.value * 100}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    left: `${fill.value * 100}%`,
  }));

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .onUpdate((e) => {
      const w = trackWidth.value || 1;
      // eslint-disable-next-line react-hooks/immutability
      fill.value = Math.min(1, Math.max(0, e.x / w));
    })
    .onEnd((e) => {
      const w = trackWidth.value || 1;
      const p = Math.min(1, Math.max(0, e.x / w));
      runOnJS(onSeek)?.(p);
    });

  const tap = Gesture.Tap()
    .enabled(!disabled)
    .onEnd((e) => {
      const w = trackWidth.value || 1;
      const p = Math.min(1, Math.max(0, e.x / w));
      // eslint-disable-next-line react-hooks/immutability
      fill.value = p;
      runOnJS(onSeek)?.(p);
    });

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <View
        style={styles.seekTrack}
        onLayout={(e) => {
          trackWidth.value = e.nativeEvent.layout.width || 1;
        }}
      >
        <View
          style={[
            styles.seekTrackBg,
            { backgroundColor: withAlpha(colors.accent, 0.16) },
          ]}
        />
        <Animated.View
          style={[
            styles.seekFill,
            { backgroundColor: colors.accent },
            fillStyle,
          ]}
        />
        <Animated.View
          style={[
            styles.seekThumb,
            {
              backgroundColor: colors.accent,
              borderColor: colors.surface,
            },
            thumbStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
});
SeekBar.displayName = "SeekBar";

// ─── Global Page-Level Floating Audio Player ────────────────────────────────

const GlobalAudioPlayer = memo(
  ({
    activeAyah,
    isPlaying,
    isDownloading,
    downloadProgress = 0,
    positionSec = 0,
    durationSec = 0,
    reciter,
    colors,
    labels,
    onPlay,
    onPause,
    onSeek,
    onSkip,
    onJumpToVerse,
    topOffset,
  }) => {
    const progress =
      durationSec > 0 ? Math.min(1, Math.max(0, positionSec / durationSec)) : 0;
    const reciterName =
      reciter?.name ||
      reciter?.englishName ||
      labels.quranAudio ||
      "Quran Audio";

    return (
      <Animated.View
        entering={FadeInDown.duration(220).easing(Easing.out(Easing.cubic))}
        exiting={FadeOutUp.duration(160).easing(Easing.in(Easing.quad))}
        style={[
          styles.globalPlayerContainer,
          {
            top: topOffset,
            backgroundColor: colors.surface,
            borderColor: withAlpha(colors.accent, 0.28),
            shadowColor: colors.shadow,
          },
        ]}
      >
        {/* Top Info Bar */}
        <View style={styles.globalPlayerTopRow}>
          <Pressable
            onPress={onJumpToVerse}
            style={({ pressed }) => [
              styles.globalPlayerAyahTag,
              { backgroundColor: withAlpha(colors.accent, 0.12) },
              pressed && { opacity: 0.8 },
            ]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Jump to Ayah ${activeAyah}`}
          >
            <Icon source="volume-high" size={14} color={colors.accent} />
            <Text
              style={[styles.globalPlayerAyahText, { color: colors.accent }]}
            >
              {labels.ayah || "Ayah"} {activeAyah}
            </Text>
            <Icon source="target" size={12} color={colors.accent} />
          </Pressable>

          <Text
            style={[styles.globalPlayerReciter, { color: colors.secondary }]}
            numberOfLines={1}
          >
            {reciterName}
          </Text>

          <View style={styles.globalPlayerTopRight}>
            <Text
              style={[styles.globalPlayerTime, { color: colors.secondary }]}
            >
              {formatTime(positionSec)} / {formatTime(durationSec)}
            </Text>
          </View>
        </View>

        {/* Seek track or Download status */}
        {isDownloading ? (
          <View style={styles.globalPlayerDlRow}>
            <View
              style={[
                styles.globalPlayerTrackBg,
                { backgroundColor: withAlpha(colors.accent, 0.16) },
              ]}
            >
              <View
                style={[
                  styles.globalPlayerDlFill,
                  {
                    backgroundColor: colors.accent,
                    width: `${Math.round((downloadProgress || 0) * 100)}%`,
                  },
                ]}
              />
            </View>
            <Text style={[styles.globalPlayerDlPct, { color: colors.accent }]}>
              {Math.round((downloadProgress || 0) * 100)}%
            </Text>
          </View>
        ) : (
          <SeekBar
            progress={progress}
            onSeek={onSeek}
            colors={colors}
            disabled={durationSec <= 0}
          />
        )}

        {/* Transport Controls */}
        <View style={styles.globalPlayerControlsRow}>
          <Pressable
            onPress={() => onSkip(-5)}
            hitSlop={10}
            style={styles.globalPlayerControlBtn}
            accessibilityLabel="Rewind 5 seconds"
          >
            <Icon source="rewind-5" size={20} color={colors.text} />
          </Pressable>

          <Pressable
            onPress={() => {
              safeHaptic(() =>
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
              );
              if (isPlaying) {
                onPause?.();
              } else {
                onPlay?.();
              }
            }}
            style={[
              styles.globalPlayerPlayBtn,
              { backgroundColor: colors.accent },
            ]}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? "Pause" : "Play"}
          >
            <Icon
              source={isPlaying ? "pause" : "play"}
              size={20}
              color="#fff"
            />
          </Pressable>

          <Pressable
            onPress={() => onSkip(5)}
            hitSlop={10}
            style={styles.globalPlayerControlBtn}
            accessibilityLabel="Forward 5 seconds"
          >
            <Icon source="fast-forward-5" size={20} color={colors.text} />
          </Pressable>
        </View>
      </Animated.View>
    );
  },
);
GlobalAudioPlayer.displayName = "GlobalAudioPlayer";

// ─── Collapsible floating header ────────────────────────────────────────────

const DIRECTION_THRESHOLD = 8;
const IDLE_RESET_MS = 180;

const TajweedGuide = memo(
  ({
    colors,
    rules = [],
    showTajweed,
    expanded,
    onToggle,
    onSelectRule,
    selectedRule,
    t,
  }) => {
    if (!showTajweed || !rules.length) return null;

    const guideTitle =
      typeof t === "function"
        ? t("Tajweed guide") || "Tajweed guide"
        : "Tajweed guide";

    return (
      <View
        style={[
          styles.tajweedGuideCard,
          {
            backgroundColor: withAlpha(colors.surface, 0.96),
            borderColor: colors.border,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${guideTitle}, ${rules.length} ${t("rules") || "rules"}`}
          style={({ pressed }) => [
            styles.tajweedGuideHeader,
            pressed && { opacity: 0.78 },
          ]}
        >
          <View
            style={[
              styles.tajweedGuideIcon,
              { backgroundColor: withAlpha(colors.accent, 0.12) },
            ]}
          >
            <Icon
              source="format-color-highlight"
              size={17}
              color={colors.accent}
            />
          </View>
          <View style={styles.tajweedGuideHeading}>
            <Text style={[styles.tajweedGuideTitle, { color: colors.text }]}>
              {guideTitle}
            </Text>
            <Text
              style={[styles.tajweedGuideHint, { color: colors.secondary }]}
            >
              {expanded
                ? t("Tap a color to learn its rule") ||
                  "Tap a color to learn its rule"
                : t("Tap to explore the color guide") ||
                  "Tap to explore the color guide"}
            </Text>
          </View>
          <View
            style={[
              styles.tajweedGuideCount,
              { backgroundColor: withAlpha(colors.accent, 0.1) },
            ]}
          >
            <Text
              style={[styles.tajweedGuideCountText, { color: colors.accent }]}
            >
              {rules.length}
            </Text>
          </View>
          <Icon
            source={expanded ? "chevron-up" : "chevron-down"}
            size={20}
            color={colors.secondary}
          />
        </Pressable>
        {expanded ? (
          <View style={styles.tajweedGuideRow}>
            {rules.map(
              ({ rule, label, color, backgroundColor, borderColor }) => {
                const active = selectedRule === rule;
                return (
                  <Pressable
                    key={rule}
                    onPress={() => onSelectRule?.(rule)}
                    accessibilityRole="button"
                    accessibilityLabel={`${t("Show Tajweed rule info for") || "Show Tajweed rule info for"} ${label}`}
                    accessibilityState={{ selected: active }}
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.tajweedGuideChip,
                      {
                        backgroundColor,
                        borderColor: active ? color : borderColor,
                        opacity: pressed ? 0.8 : 1,
                        borderWidth: active ? 1.5 : StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.tajweedGuideDot,
                        { backgroundColor: color },
                      ]}
                    />
                    <Text style={[styles.tajweedGuideChipText, { color }]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              },
            )}
          </View>
        ) : null}
      </View>
    );
  },
);
TajweedGuide.displayName = "TajweedGuide";

const FloatingPillHeader = memo(
  ({
    surah,
    canGoPrev,
    canGoNext,
    onPrev,
    onNext,
    onPins,
    onTranslate,
    onReaderSettings,
    onBack,
    colors,
    labels,
    scrollY,
    menuVisible,
    setMenuVisible,
  }) => {
    const insets = useSafeAreaInsets();
    const { language } = useAppLanguageStore();
    const rtl = isRTL(language);

    const enterProgress = useSharedValue(0);
    const compactProgress = useSharedValue(0);
    const lastScrollY = useSharedValue(0);
    const lastDirection = useSharedValue(0);
    const lastChangeTime = useSharedValue(0);

    useEffect(() => {
      enterProgress.value = withSpring(1, ENTER_SPRING);
      return () => {
        cancelAnimation(enterProgress);
        cancelAnimation(compactProgress);
      };
    }, [enterProgress, compactProgress]);

    useAnimatedReaction(
      () => scrollY.value,
      (y, prevY) => {
        if (prevY == null) {
          lastScrollY.value = y;
          return;
        }
        const delta = y - lastScrollY.value;
        if (Math.abs(delta) < DIRECTION_THRESHOLD) return;

        const now = Date.now();
        const direction = delta > 0 ? 1 : -1;

        if (
          lastDirection.value !== 0 &&
          direction !== lastDirection.value &&
          now - lastChangeTime.value < IDLE_RESET_MS
        ) {
          lastScrollY.value = y;
          return;
        }

        lastDirection.value = direction;
        lastChangeTime.value = now;

        if (direction > 0) {
          // eslint-disable-next-line react-hooks/immutability
          compactProgress.value = withSpring(1, COMPACT_SPRING);
        } else {
          compactProgress.value = withSpring(0, COMPACT_SPRING);
        }
        lastScrollY.value = y;
      },
    );

    const headerStyle = useAnimatedStyle(() => {
      const enterY = interpolate(
        enterProgress.value,
        [0, 1],
        [-24, 0],
        Extrapolation.CLAMP,
      );
      const enterOpacity = interpolate(
        enterProgress.value,
        [0, 0.4, 1],
        [0, 0.85, 1],
        Extrapolation.CLAMP,
      );
      return {
        opacity: enterOpacity,
        transform: [{ translateY: enterY }],
      };
    });

    const titleStyle = useAnimatedStyle(() => {
      const p = compactProgress.value;
      return {
        flexGrow: interpolate(p, [0, 1], [1, 1.28], Extrapolation.CLAMP),
        maxWidth: interpolate(p, [0, 1], [170, 220], Extrapolation.CLAMP),
        marginHorizontal: interpolate(p, [0, 1], [2, 4], Extrapolation.CLAMP),
      };
    });

    const secondaryStyle = useAnimatedStyle(() => {
      const p = compactProgress.value;
      return {
        opacity: interpolate(p, [0, 0.35, 1], [1, 0.2, 0], Extrapolation.CLAMP),
        transform: [
          { scale: interpolate(p, [0, 1], [1, 0.72], Extrapolation.CLAMP) },
        ],
        width: interpolate(p, [0, 1], [38, 0], Extrapolation.CLAMP),
        marginHorizontal: 0,
        overflow: "hidden",
      };
    });

    const backIcon = rtl ? "arrow-right" : "arrow-left";
    const prevIcon = rtl ? "chevron-right" : "chevron-left";
    const nextIcon = rtl ? "chevron-left" : "chevron-right";

    return (
      <Animated.View
        style={[
          styles.pillHeaderWrapper,
          { paddingTop: insets.top + 6 },
          headerStyle,
        ]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.pillRow,
            { flexDirection: rtl ? "row-reverse" : "row" },
          ]}
        >
          <MiniPill
            onPress={onBack}
            icon={backIcon}
            accessibilityLabel={labels.back}
            colors={colors}
            rtl={rtl}
            size={38}
          />

          <MiniPill
            onPress={onPrev}
            disabled={!canGoPrev}
            icon={prevIcon}
            accessibilityLabel={labels.prev}
            colors={colors}
            rtl={rtl}
            size={38}
          />

          <Animated.View style={[styles.titleCapsuleWrapper, titleStyle]}>
            <View
              style={[
                styles.titleCapsuleInner,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                },
              ]}
            >
              <Text
                style={[styles.pillArabic, { color: colors.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {surah?.name ?? "—"}
              </Text>
            </View>
          </Animated.View>

          <MiniPill
            onPress={onNext}
            disabled={!canGoNext}
            icon={nextIcon}
            accessibilityLabel={labels.next}
            colors={colors}
            rtl={rtl}
            size={38}
          />

          <Animated.View
            style={[secondaryStyle, styles.secondaryActionWrapper]}
            pointerEvents="box-none"
          >
            <Menu
              visible={menuVisible}
              onDismiss={() => setMenuVisible(false)}
              anchor={
                <MiniPill
                  onPress={() => setMenuVisible((value) => !value)}
                  icon="dots-vertical"
                  accessibilityLabel={labels.menu || "More options"}
                  colors={colors}
                  rtl={rtl}
                  size={38}
                />
              }
              contentStyle={{
                backgroundColor: colors.surface,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: colors.border,
                overflow: "hidden",
              }}
            >
              <Menu.Item
                leadingIcon="translate"
                title={labels.translate}
                onPress={() => {
                  setMenuVisible(false);
                  onTranslate();
                }}
                titleStyle={{ color: colors.text }}
              />
              <Menu.Item
                leadingIcon="pin-outline"
                title={labels.pins}
                onPress={() => {
                  setMenuVisible(false);
                  onPins();
                }}
                titleStyle={{ color: colors.text }}
              />
              <Menu.Item
                leadingIcon="tune-variant"
                title={labels.readerSettings || "Reader settings"}
                onPress={() => {
                  setMenuVisible(false);
                  onReaderSettings();
                }}
                titleStyle={{ color: colors.text }}
              />
            </Menu>
          </Animated.View>
        </View>
      </Animated.View>
    );
  },
);
FloatingPillHeader.displayName = "FloatingPillHeader";

// ─── Main screen ────────────────────────────────────────────────────────────

const SurahDetails = () => {
  const params = useLocalSearchParams();
  const {
    surahId: paramSurahId,
    surahName,
    ayahId,
    verseId,
    paraId: rawParaId,
  } = params;
  const normalizedParaId = Number(
    Array.isArray(rawParaId) ? rawParaId[0] : rawParaId,
  );
  const para = useMemo(
    () =>
      Number.isInteger(normalizedParaId)
        ? PARA_LIST.find((item) => item.juz === normalizedParaId) || null
        : null,
    [normalizedParaId],
  );

  const navigation = useNavigation();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { showAlert, showToast } = useAppAlert();
  const { translationLanguage, setTranslationLanguage } =
    useQuranTranslationStore();
  const arabicFontSize = useReadingPreferencesStore(
    (state) => state.arabicFontSize,
  );
  const translationFontSize = useReadingPreferencesStore(
    (state) => state.translationFontSize,
  );
  const translationLineHeight = useReadingPreferencesStore(
    (state) => state.lineHeight,
  );
  const arabicFontFamily = useReadingPreferencesStore(
    (state) => state.arabicFontFamily,
  );
  const translationFontFamily = useReadingPreferencesStore(
    (state) => state.translationFontFamily,
  );
  const showArabic = useReadingPreferencesStore(
    (state) => state.showArabic,
  );
  const showTranslation = useReadingPreferencesStore(
    (state) => state.showTranslation,
  );
  const showTafseer = useReadingPreferencesStore(
    (state) => state.showTafseer,
  );
  const markVerseRead = useQuranProgressStore((state) => state.markVerseRead);
  const markVersePlayed = useQuranProgressStore(
    (state) => state.markVersePlayed,
  );

  const listRef = useRef(null);
  const isMounted = useRef(true);
  const showScrollTopRef = useRef(false);
  const currentTopIndexRef = useRef(0);
  const lastSavedIndexRef = useRef(null);
  const hasUserScrolledRef = useRef(false);
  const indexSaveTimer = useRef(null);
  const scrollRetryTimer = useRef(null);
  const lastReadDismissTimer = useRef(null);
  const lastPlayedDismissTimer = useRef(null);
  const lastAudioSectionRef = useRef(null);

  const scrollY = useSharedValue(0);

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [showTajweed, setShowTajweed] = useState(false);
  const [tajweedPreferenceLoaded, setTajweedPreferenceLoaded] = useState(false);
  const [tajweedGuideExpanded, setTajweedGuideExpanded] = useState(false);
  const [selectedTajweedRule, setSelectedTajweedRule] = useState(null);

  useEffect(() => {
    let active = true;
    const loadTajweedPreference = async () => {
      try {
        const stored = await AsyncStorage.getItem(
          "surah_details_tajweed_visibility",
        );
        if (active) {
          setShowTajweed(stored === "true");
        }
      } catch (error) {
        console.warn("Failed to load Tajweed visibility preference:", error);
        if (active) setShowTajweed(false);
      } finally {
        if (active) setTajweedPreferenceLoaded(true);
      }
    };
    loadTajweedPreference();

    return () => {
      active = false;
    };
  }, []);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [headerMenuVisible, setHeaderMenuVisible] = useState(false);
  const [readerSettingsVisible, setReaderSettingsVisible] = useState(false);
  const [actionVerse, setActionVerse] = useState(null);
  const [actionIsBookmarked, setActionIsBookmarked] = useState(false);
  const [pins, setPins] = useState([]);
  const [pinsVisible, setPinsVisible] = useState(false);
  const [paraBulkDownload, setParaBulkDownload] = useState({
    isDownloading: false,
    isPaused: false,
    progress: 0,
    completed: 0,
    failedCount: 0,
    activeDownloads: [],
    downloadedBytes: 0,
  });
  const [readerDownloadedAudio, setReaderDownloadedAudio] = useState({
    key: null,
    ids: new Set(),
  });
  const paraBulkControlRef = useRef({
    paused: false,
    cancelled: false,
    running: false,
  });
  const paraDownloadNotificationRef = useRef({
    active: false,
    title: "",
    percent: 0,
    completed: 0,
    total: 0,
    downloadedBytes: 0,
    totalBytes: null,
    paused: false,
  });
  const surahDownloadNotificationRef = useRef({ active: false, title: "" });
  const [highlightedAyahId, setHighlightedAyahId] = useState(null);
  const [expandedTafseerIds, setExpandedTafseerIds] = useState(() => new Set());

  const [lastReadIndex, setLastReadIndex] = useState(null);
  const [lastReadAyah, setLastReadAyah] = useState(null);
  const [lastReadVerseId, setLastReadVerseId] = useState(null);
  const [showLastReadBtn, setShowLastReadBtn] = useState(false);
  const [lastPlayedAyah, setLastPlayedAyah] = useState(null);
  const [lastPlayedSurah, setLastPlayedSurah] = useState(null);
  const [showLastPlayedBtn, setShowLastPlayedBtn] = useState(false);

  const highlightProgress = useSharedValue(0);

  const surah = useMemo(() => {
    if (rawParaId != null) {
      if (!para) return null;
      const startSurah = getSurahByIndex(para.start.surah);
      if (!startSurah) return null;
      return {
        ...startSurah,
        index: para.juz,
        name: para.name_ar,
        tname: para.name_en,
      };
    }

    const id = Number(
      Array.isArray(paramSurahId) ? paramSurahId[0] : paramSurahId,
    );
    if (Number.isFinite(id) && id >= 1 && id <= 114) {
      const fromHelper = getSurahByIndex?.(id);
      if (fromHelper) return fromHelper;
      return SURAH_LIST.find((s) => s.index === id) || null;
    }

    const name = (() => {
      const raw = Array.isArray(surahName) ? surahName[0] : surahName;
      if (!raw || typeof raw !== "string") return null;
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    })();

    if (name) {
      return SURAH_LIST.find((s) => s.name === name) || null;
    }
    return null;
  }, [paramSurahId, surahName, rawParaId, para]);

  const surahId = para?.start.surah ?? surah?.index ?? -1;
  const readerKey = para ? `para_${para.juz}` : `surah_${surahId}`;

  const targetAyahId = useMemo(() => {
    const rawValue = Array.isArray(ayahId) ? ayahId[0] : ayahId;
    const fallbackValue = Array.isArray(verseId) ? verseId[0] : verseId;
    const sourceValue = rawValue ?? fallbackValue;
    const parsed = Number(sourceValue);
    return Number.isFinite(parsed) ? parsed : null;
  }, [ayahId, verseId]);
  const targetSurahId = useMemo(() => {
    const rawValue = Array.isArray(paramSurahId)
      ? paramSurahId[0]
      : paramSurahId;
    const parsed = Number(rawValue);
    return Number.isInteger(parsed) ? parsed : para?.start.surah ?? null;
  }, [paramSurahId, para]);

  const colors = useMemo(
    () => ({
      text: theme.colors.onSurface,
      secondary:
        theme.colors.onSurfaceVariant ||
        withAlpha(theme.colors.onSurface, 0.65),
      accent: theme.colors.progressColor || theme.colors.primary,
      dark: Boolean(theme.dark),
      surface: theme.colors.surface,
      background: theme.colors.background,
      border:
        theme.colors.outlineVariant ||
        (theme.dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)"),
      shadow: theme.dark ? "#000" : "#000",
      primary: theme.colors.primary,
      buttonText: theme.colors.buttonText || "#fff",
      error: theme.colors.error,
    }),
    [theme],
  );

  const labels = useMemo(
    () => ({
      back: t("Back"),
      prev: t(para ? "Previous Para" : "Previous Surah"),
      next: t(para ? "Next Para" : "Next Surah"),
      pins: t("Pinned locations"),
      translate: t("Translation language"),
      menu: t("More options") || "More options",
      readerSettings: t("Reader settings") || "Reader settings",
      showTajweed: t("Show Tajweed") || "Show Tajweed",
      hideTajweed: t("Hide Tajweed") || "Hide Tajweed",
      tajweed: t("Tajweed") || "Tajweed",
      meccan: t("Meccan") || "Meccan",
      medinan: t("Medinan") || "Medinan",
      verses: t("verses") || "verses",
      downloadAll: t(
        para ? "Download full para" : "Download full surah",
      ),
      downloadingAll: t(
        para ? "Downloading para…" : "Downloading surah…",
      ),
      allDownloaded: t("All ayahs downloaded") || "All ayahs downloaded",
      download: t("Download") || "Download",
      done: t("Done") || "Done",
      cancel: t("Cancel") || "Cancel",
      pause: t("Pause") || "Pause",
      resume: t("Resume") || "Resume",
      retry: t("Retry") || "Retry",
      failed: t("failed") || "failed",
      tapToRetry: t("Tap to retry") || "Tap to retry",
      downloading: t("Downloading") || "Downloading",
      sizeUnknown: t("size unknown") || "size unknown",
      ayahs: t("ayahs") || "ayahs",
      ayah: t("Ayah") || "Ayah",
      quranAudio: t("Quran Audio") || "Quran Audio",
      playAudioForAyah: t("Play audio for Ayah"),
      pauseAudioForAyah: t("Pause audio for Ayah"),
      downloadAudioForAyah: t("Download audio for Ayah"),
    }),
    [para, t],
  );

  const getScrollStorageKey = useCallback(() => {
    if (surahId <= 0) return null;
    return para
      ? `quran_reader_scroll_${readerKey}`
      : `surah_details_scroll_${surahId}`;
  }, [para, readerKey, surahId]);

  const getPinsStorageKey = useCallback(() => {
    if (surahId <= 0) return null;
    return para
      ? `quran_reader_pins_${readerKey}`
      : `surah_details_pins_${surahId}`;
  }, [para, readerKey, surahId]);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      paraBulkControlRef.current.paused = false;
      if (indexSaveTimer.current) clearTimeout(indexSaveTimer.current);
      if (scrollRetryTimer.current) clearTimeout(scrollRetryTimer.current);
      if (lastReadDismissTimer.current)
        clearTimeout(lastReadDismissTimer.current);
      if (lastPlayedDismissTimer.current)
        clearTimeout(lastPlayedDismissTimer.current);
    };
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlightedAyahId(null);
    setExpandedTafseerIds(new Set());
    setSelectedTajweedRule(null);
    setTajweedGuideExpanded(false);
    setShowScrollTop(false);
    showScrollTopRef.current = false;
    currentTopIndexRef.current = 0;
    lastSavedIndexRef.current = null;
    hasUserScrolledRef.current = false;
    setLastReadIndex(null);
    setLastReadAyah(null);
    setLastReadVerseId(null);
    setShowLastReadBtn(false);
    setLastPlayedAyah(null);
    setLastPlayedSurah(null);
    setShowLastPlayedBtn(false);
    setParaBulkDownload({
      isDownloading: false,
      isPaused: false,
      progress: 0,
      completed: 0,
      failedCount: 0,
      activeDownloads: [],
      downloadedBytes: 0,
    });
    paraBulkControlRef.current.cancelled = true;
    paraBulkControlRef.current.paused = false;
    paraBulkControlRef.current.running = false;
    if (lastReadDismissTimer.current)
      clearTimeout(lastReadDismissTimer.current);
    if (lastPlayedDismissTimer.current)
      clearTimeout(lastPlayedDismissTimer.current);
    scrollY.value = 0;
    cancelAnimation(highlightProgress);

    let active = true;
    const loadLastRead = async () => {
      const key = getScrollStorageKey();
      if (!key) return;
      try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const idx = Number(parsed?.index);
        const storedVerseId = Number(parsed?.verseId);
        const allArabicVerses = getQuranVerses("arabic");
        const storedVerse = allArabicVerses.find(
          (verse) => verse.id === storedVerseId,
        );
        const readerVerses = para
          ? allArabicVerses.filter(
              (verse) =>
                compareReference(verse, para.start) >= 0 &&
                compareReference(verse, para.end) <= 0,
            )
          : getArabicVersesForSurah(surahId);
        const savedIndex = storedVerse
          ? readerVerses.findIndex((verse) => verse.id === storedVerse.id)
          : idx;
        if (
          active &&
          isMounted.current &&
          Number.isFinite(savedIndex) &&
          savedIndex > 2
        ) {
          const ayah = Number(parsed?.ayah);
          setLastReadIndex(savedIndex);
          setLastReadAyah(storedVerse?.ayah ?? (Number.isFinite(ayah) ? ayah : null));
          setLastReadVerseId(storedVerse?.id ?? null);
          setShowLastReadBtn(true);
          lastReadDismissTimer.current = setTimeout(
            () => setShowLastReadBtn(false),
            5000,
          );
        }
      } catch {}
    };
    loadLastRead();

    return () => {
      active = false;
    };
  }, [
    readerKey,
    surahId,
    para,
    getScrollStorageKey,
    scrollY,
    highlightProgress,
  ]);

  useEffect(() => {
    let active = true;
    const loadPins = async () => {
      const key = getPinsStorageKey();
      if (!key) return;
      try {
        const raw = await AsyncStorage.getItem(key);
        const stored = JSON.parse(raw || "[]");
        if (active && isMounted.current) {
          setPins(Array.isArray(stored) ? stored : []);
        }
      } catch {
        if (active && isMounted.current) setPins([]);
      }
    };
    loadPins();
    return () => {
      active = false;
    };
  }, [getPinsStorageKey]);

  useFocusEffect(
    useCallback(() => {
      navigation.setOptions({ headerShown: false });
    }, [navigation]),
  );

  const verses = useMemo(() => {
    if (surahId <= 0) return [];
    if (para) {
      return getQuranVerses("arabic").filter(
        (verse) =>
          compareReference(verse, para.start) >= 0 &&
          compareReference(verse, para.end) <= 0,
      );
    }
    return getArabicVersesForSurah(surahId);
  }, [para, surahId]);

  const scrollToVerse = useCallback(
    (index, viewPosition = AUDIO_FOCUS_VIEW_POSITION, animated = true) => {
      if (index < 0 || index >= verses.length) return;
      requestAnimationFrame(() => {
        if (!isMounted.current) return;
        try {
          listRef.current?.scrollToIndex?.({
            index,
            animated,
            viewPosition,
          });
        } catch {}
      });
    },
    [verses],
  );

  // ─── Audio registry ───────────────────────────────────────────────────────
  const audioPlayer = useAudioPlayer();
  const {
    durationMap,
    sizeMap,
    downloadingId,
    downloadProgressMap,
    playingId,
    playingSurahId,
    expandedId,
    isDownloadingAll,
    bulkProgress,
    bulkPaused,
    bulkActiveDownloads,
    singleDownloadMetrics,
    bulkDownloadedBytes,
    bulkTotalBytes,
    bulkFailedCount,
    totalBytesLabel,
    reciter,
    errorMsg,
    downloadAudioFileForSurah,
    playVerse,
    pauseVerse,
    downloadAll,
    pauseDownloadAll,
    resumeDownloadAll,
    cancelDownloadAll,
  } = audioPlayer;
  const reciterId = reciter?.id;
  const readerAudioKey = `${readerKey}:${reciterId ?? "none"}`;
  const readerDownloadNotificationTitle = para
    ? `Downloading Para ${para.name_en || para.juz}`
    : `Downloading ${surah?.tname || "Surah"}`;

  useEffect(() => {
    const notification = surahDownloadNotificationRef.current;
    if (para || !notification.active) return;

    const finished = !isDownloadingAll && !bulkPaused && bulkProgress >= 1;
    const cancelled = !isDownloadingAll && !bulkPaused && !finished;
    const percent = Math.min(100, Math.round((bulkProgress || 0) * 100));
    if (!isDownloadingAll && !bulkPaused) notification.active = false;

    updateDownloadNotification({
      title: notification.title,
      percent,
      completed: Math.round((bulkProgress || 0) * verses.length),
      total: verses.length,
      downloadedBytes: bulkDownloadedBytes,
      totalBytes: bulkTotalBytes,
      totalBytesApproximate: bulkTotalBytes != null,
      finished,
      cancelled,
      paused: bulkPaused,
      failed: bulkFailedCount,
    });
  }, [
    bulkDownloadedBytes,
    bulkFailedCount,
    bulkPaused,
    bulkProgress,
    bulkTotalBytes,
    isDownloadingAll,
    para,
    verses.length,
  ]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!reciterId) {
        setReaderDownloadedAudio({ key: readerAudioKey, ids: new Set() });
        return () => {
          active = false;
        };
      }

      const scanDownloads = async () => {
        try {
          const downloadedIds = await getDownloadedAyahIds(reciterId, verses);
          if (active) {
            setReaderDownloadedAudio({ key: readerAudioKey, ids: downloadedIds });
          }
        } catch (error) {
          console.error("Failed to scan downloaded reader audio:", error);
          if (active) {
            showAlert(
              t("Error"),
              t("Failed to check downloaded audio"),
            );
          }
        }
      };

      scanDownloads();
      return () => {
        active = false;
      };
    }, [readerAudioKey, reciterId, showAlert, t, verses]),
  );
  const readerDownloadedIds =
    readerDownloadedAudio.key === readerAudioKey
      ? readerDownloadedAudio.ids
      : null;
  const readerDownloadedCount = readerDownloadedIds?.size ?? 0;

  const activeAudioAyah = audioPlayer.activeAyah;
  const activeAudioSurahId = para
    ? audioPlayer.registeredSurahId
    : surahId;
  const isPlayingInThisSurah =
    playingSurahId === activeAudioSurahId &&
    playingId != null &&
    (para
      ? verses.some(
          (verse) =>
            verse.surah === playingSurahId && verse.ayah === playingId,
        )
      : playingId <= verses.length);
  const audioPlayerVisible = Boolean(
    audioPlayer.isVisible && activeAudioAyah != null,
  );
  const { registerSurah } = audioPlayer;
  const { setPlaybackSequence } = audioPlayer;
  const registeredReaderRef = useRef(null);
  const registrationSurahId = targetSurahId ?? surahId;
  const registrationKey = `${readerKey}_${registrationSurahId}`;

  useEffect(() => {
    if (registeredReaderRef.current === registrationKey) return;
    registeredReaderRef.current = registrationKey;
    lastAudioSectionRef.current = registrationSurahId;
    registerSurah(registrationSurahId);
  }, [registerSurah, registrationKey, registrationSurahId]);

  useFocusEffect(
    useCallback(() => {
      setPlaybackSequence(
        para
          ? verses.map(({ surah: verseSurah, ayah }) => ({
              surah: verseSurah,
              ayah,
            }))
          : null,
      );
      return () => setPlaybackSequence(null);
    }, [para, setPlaybackSequence, verses]),
  );

  const downloadReaderVerse = useCallback(
    async (verseSurahId, ayah) => {
      const downloaded = await audioPlayer.downloadVerseForSurah(
        verseSurahId,
        ayah,
      );
      if (downloaded === true) {
        const verse = verses.find(
          (item) => item.surah === verseSurahId && item.ayah === ayah,
        );
        if (verse) {
          setReaderDownloadedAudio((current) => {
            const ids =
              current.key === readerAudioKey ? current.ids : new Set();
            if (ids.has(verse.id)) return current;
            const next = new Set(ids);
            next.add(verse.id);
            return { key: readerAudioKey, ids: next };
          });
        }
      }
      return downloaded;
    },
    [audioPlayer, readerAudioKey, verses],
  );

  const downloadAllForReader = useCallback(async () => {
    if (!para) {
      if (isDownloadingAll) return;
      let canNotify = false;
      try {
        canNotify = await prepareDownloadNotification();
      } catch (error) {
        console.warn("Unable to enable Quran audio download notifications:", error);
      }
      if (!canNotify) {
        showAlert(
          t("Notifications disabled") || "Notifications disabled",
          t("Enable notifications to see Quran audio download progress.") ||
            "Enable notifications to see Quran audio download progress.",
        );
      }
      surahDownloadNotificationRef.current = {
        active: canNotify,
        title: readerDownloadNotificationTitle,
      };
      if (canNotify) {
        updateDownloadNotification({
          title: readerDownloadNotificationTitle,
          percent: Math.min(100, Math.round((bulkProgress || 0) * 100)),
          completed: Math.round((bulkProgress || 0) * verses.length),
          total: verses.length,
          downloadedBytes: bulkDownloadedBytes,
          totalBytes: bulkTotalBytes,
          totalBytesApproximate: bulkTotalBytes != null,
        });
      }
      await downloadAll();
      try {
        const downloadedIds = await getDownloadedAyahIds(reciterId, verses);
        setReaderDownloadedAudio({ key: readerAudioKey, ids: downloadedIds });
      } catch (error) {
        console.error("Failed to refresh downloaded Surah audio:", error);
        showAlert(t("Error"), t("Failed to check downloaded audio"));
      }
      return;
    }
    if (paraBulkDownload.isDownloading) return;

    if (!reciterId) {
      showAlert(t("Error"), t("Please select a reciter first"));
      return;
    }
    if (paraBulkControlRef.current.running) return;
    const control = {
      paused: false,
      cancelled: false,
      running: true,
    };
    paraBulkControlRef.current = control;

    let downloadedIds;
    try {
      downloadedIds = await getDownloadedAyahIds(reciterId, verses);
      setReaderDownloadedAudio({ key: readerAudioKey, ids: downloadedIds });
    } catch (error) {
      control.running = false;
      console.error("Failed to scan downloaded Para audio:", error);
      showAlert(t("Error"), t("Failed to check downloaded audio"));
      return;
    }

    const pendingVerses = verses.filter(
      (verse) => !downloadedIds.has(verse.id),
    );
    if (pendingVerses.length === 0) {
      control.running = false;
      return;
    }

    const progressByVerse = new Map();
    const bytesByVerse = new Map();
    const totalBytesByVerse = new Map();
    let completed = downloadedIds.size;
    let failedCount = 0;
    let completedBytes = 0;
    let nextIndex = 0;
    setParaBulkDownload({
      isDownloading: true,
      isPaused: false,
      progress: completed / verses.length,
      completed,
      failedCount: 0,
      activeDownloads: [],
      downloadedBytes: 0,
    });

    const updateProgress = () => {
      const activeProgress = Array.from(progressByVerse.values()).reduce(
        (sum, value) => sum + value,
        0,
      );
      const activeBytes = Array.from(bytesByVerse.values()).reduce(
        (sum, value) => sum + value,
        0,
      );
      const knownFileSizes = Array.from(totalBytesByVerse.values());
      const estimatedTotalBytes =
        knownFileSizes.length > 0
          ? (knownFileSizes.reduce((sum, size) => sum + size, 0) /
              knownFileSizes.length) *
            pendingVerses.length
          : null;
      const downloadedBytes = completedBytes + activeBytes;
      const progress = Math.min(1, (completed + activeProgress) / verses.length);
      const allAttempted = completed + failedCount >= verses.length;
      const notificationPercent = allAttempted
        ? 100
        : Math.min(
            99,
            estimatedTotalBytes > 0
              ? (downloadedBytes / estimatedTotalBytes) * 100
              : progress * 100,
          );
      if (isMounted.current) {
        setParaBulkDownload((current) => ({
          ...current,
          progress,
          activeDownloads: Array.from(
            progressByVerse,
            ([verseId, progress]) => {
              const verse = verses.find((item) => item.id === verseId);
              return { ayah: verse?.ayah ?? 0, progress };
            },
          ),
          downloadedBytes,
        }));
      }
      const notification = paraDownloadNotificationRef.current;
      notification.percent = Math.min(100, notificationPercent);
      notification.completed = completed;
      notification.total = verses.length;
      notification.downloadedBytes = downloadedBytes;
      notification.totalBytes = estimatedTotalBytes;
      if (notification.active) {
        updateDownloadNotification({
          title: notification.title,
          percent: notification.percent,
          completed,
          total: verses.length,
          downloadedBytes,
          totalBytes: estimatedTotalBytes,
          totalBytesApproximate: estimatedTotalBytes != null,
          paused: notification.paused,
        });
      }
    };

    let canNotify = false;
    try {
      canNotify = await prepareDownloadNotification();
    } catch (error) {
      console.warn("Unable to enable Quran audio download notifications:", error);
    }
    if (!canNotify) {
      showAlert(
        t("Notifications disabled") || "Notifications disabled",
        t("Enable notifications to see Quran audio download progress.") ||
          "Enable notifications to see Quran audio download progress.",
      );
    }
    paraDownloadNotificationRef.current = {
      active: canNotify,
      title: readerDownloadNotificationTitle,
      percent: Math.min(100, Math.round((completed / verses.length) * 100)),
      completed,
      total: verses.length,
      downloadedBytes: 0,
      totalBytes: null,
      paused: false,
    };
    if (canNotify) {
      updateDownloadNotification({
        title: readerDownloadNotificationTitle,
        percent: paraDownloadNotificationRef.current.percent,
        completed,
        total: verses.length,
        downloadedBytes: 0,
        totalBytes: null,
      });
    }

    const worker = async () => {
      while (!control.cancelled) {
        while (
          control.paused &&
          !control.cancelled
        ) {
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
        if (control.cancelled) return;

        const verse = pendingVerses[nextIndex];
        if (!verse) return;
        nextIndex += 1;
        progressByVerse.set(verse.id, 0);
        bytesByVerse.set(verse.id, 0);
        updateProgress();

        const downloaded = await downloadAudioFileForSurah(
          verse.surah,
          verse.ayah,
          {
            onProgress: (progress) => {
              progressByVerse.set(verse.id, progress);
              updateProgress();
            },
            onBytesProgress: ({ bytesWritten, totalBytes }) => {
              bytesByVerse.set(verse.id, bytesWritten || 0);
              if (Number.isFinite(totalBytes) && totalBytes > 0) {
                totalBytesByVerse.set(verse.id, totalBytes);
              }
              updateProgress();
            },
          },
        );

        progressByVerse.delete(verse.id);
        const verseBytes = bytesByVerse.get(verse.id) || 0;
        bytesByVerse.delete(verse.id);
        if (downloaded) {
          completedBytes += verseBytes;
          completed += 1;
          if (isMounted.current) {
            setReaderDownloadedAudio((current) => {
              const ids =
                current.key === readerAudioKey ? current.ids : new Set();
              if (ids.has(verse.id)) return current;
              const next = new Set(ids);
              next.add(verse.id);
              return { key: readerAudioKey, ids: next };
            });
          }
        } else {
          failedCount += 1;
        }
        if (isMounted.current) {
          setParaBulkDownload((current) => ({
            ...current,
            completed,
            failedCount,
          }));
        }
        updateProgress();
      }
    };

    try {
      await Promise.all(
        Array.from(
          { length: Math.min(SURAH_DOWNLOAD_CONCURRENCY, pendingVerses.length) },
          () => worker(),
        ),
      );
    } finally {
      const notification = paraDownloadNotificationRef.current;
      if (notification.active) {
        await updateDownloadNotification({
          title: notification.title,
          percent: notification.percent,
          completed: notification.completed,
          total: notification.total,
          downloadedBytes: notification.downloadedBytes,
          totalBytes: notification.totalBytes,
          totalBytesApproximate: notification.totalBytes != null,
          cancelled: control.cancelled,
          finished: !control.cancelled,
          failed: failedCount,
        });
        notification.active = false;
      }
      if (isMounted.current) {
        setParaBulkDownload((current) => ({
          ...current,
          isDownloading: false,
          isPaused: false,
          activeDownloads: [],
        }));
      }
      control.paused = false;
      control.running = false;
    }
  }, [
    bulkDownloadedBytes,
    bulkProgress,
    bulkTotalBytes,
    downloadAudioFileForSurah,
    downloadAll,
    isDownloadingAll,
    para,
    paraBulkDownload.isDownloading,
    readerDownloadNotificationTitle,
    readerAudioKey,
    reciterId,
    showAlert,
    t,
    verses,
  ]);

  const pauseReaderDownloadAll = useCallback(() => {
    if (!para) return pauseDownloadAll();
    paraBulkControlRef.current.paused = true;
    setParaBulkDownload((current) => ({ ...current, isPaused: true }));
    const notification = paraDownloadNotificationRef.current;
    notification.paused = true;
    if (notification.active) {
      updateDownloadNotification({
        title: notification.title,
        percent: notification.percent,
        completed: notification.completed,
        total: notification.total,
        downloadedBytes: notification.downloadedBytes,
        totalBytes: notification.totalBytes,
        totalBytesApproximate: notification.totalBytes != null,
        paused: true,
      });
    }
  }, [para, pauseDownloadAll]);

  const resumeReaderDownloadAll = useCallback(() => {
    if (!para) return resumeDownloadAll();
    paraBulkControlRef.current.paused = false;
    setParaBulkDownload((current) => ({ ...current, isPaused: false }));
    const notification = paraDownloadNotificationRef.current;
    notification.paused = false;
    if (notification.active) {
      updateDownloadNotification({
        title: notification.title,
        percent: notification.percent,
        completed: notification.completed,
        total: notification.total,
        downloadedBytes: notification.downloadedBytes,
        totalBytes: notification.totalBytes,
        totalBytesApproximate: notification.totalBytes != null,
      });
    }
  }, [para, resumeDownloadAll]);

  const cancelReaderDownloadAll = useCallback(() => {
    if (!para) return cancelDownloadAll();
    paraBulkControlRef.current.cancelled = true;
    paraBulkControlRef.current.paused = false;
    setParaBulkDownload((current) => ({
      ...current,
      isPaused: false,
    }));
    const notification = paraDownloadNotificationRef.current;
    if (notification.active) {
      notification.active = false;
      updateDownloadNotification({
        title: notification.title,
        percent: notification.percent,
        completed: notification.completed,
        total: notification.total,
        downloadedBytes: notification.downloadedBytes,
        totalBytes: notification.totalBytes,
        totalBytesApproximate: notification.totalBytes != null,
        cancelled: true,
      });
    }
  }, [cancelDownloadAll, para]);

  const audioResumeKey = useMemo(
    () =>
      surahId > 0 && reciterId != null
        ? para
          ? `para_audio_last_${reciterId}_${para.juz}`
          : `surah_audio_last_${reciterId}_${surahId}`
        : null,
    [para, reciterId, surahId],
  );

  useEffect(() => {
    if (
      !audioResumeKey ||
      playingId == null ||
      !isPlayingInThisSurah ||
      playingSurahId == null
    ) {
      return;
    }
    const stored = para
      ? JSON.stringify({ surah: playingSurahId, ayah: playingId })
      : String(playingId);
    AsyncStorage.setItem(audioResumeKey, stored).catch((error) => {
      console.warn("Failed to save Quran audio resume position:", error);
    });
    AsyncStorage.setItem(
      LAST_PLAYED_AUDIO_KEY,
      JSON.stringify({
        type: para ? "para" : "surah",
        paraId: para?.juz ?? null,
        surahId: playingSurahId,
        ayah: playingId,
      }),
    ).catch((error) => {
      console.warn("Failed to save the last played Quran audio:", error);
    });
  }, [
    audioResumeKey,
    isPlayingInThisSurah,
    para,
    playingId,
    playingSurahId,
  ]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const loadLastPlayedAyah = async () => {
        if (!audioResumeKey) return;
        try {
          const raw = await AsyncStorage.getItem(audioResumeKey);
          const parsed = para ? JSON.parse(raw || "{}") : null;
          const storedAyah = para ? Number(parsed?.ayah) : Number(raw);
          const storedSurah = para
            ? Number(parsed?.surah)
            : surahId;
          if (
            active &&
            Number.isFinite(storedAyah) &&
            verses.some(
              (verse) =>
                verse.ayah === storedAyah &&
                (!para || verse.surah === storedSurah),
            )
          ) {
            setLastPlayedAyah(storedAyah);
            setLastPlayedSurah(storedSurah);
            setShowLastPlayedBtn(true);
            lastPlayedDismissTimer.current = setTimeout(
              () => setShowLastPlayedBtn(false),
              5000,
            );
          }
        } catch {}
      };
      loadLastPlayedAyah();
      return () => {
        active = false;
        if (lastPlayedDismissTimer.current)
          clearTimeout(lastPlayedDismissTimer.current);
      };
    }, [audioResumeKey, para, surahId, verses]),
  );

  // Auto scroll to verse when playingId changes
  useEffect(() => {
    if (!isPlayingInThisSurah || targetAyahId != null) return;
    const idx = verses.findIndex(
      (verse) =>
        verse.ayah === playingId &&
        (!para || verse.surah === playingSurahId),
    );
    scrollToVerse(idx);
  }, [
    isPlayingInThisSurah,
    para,
    playingId,
    playingSurahId,
    scrollToVerse,
    targetAyahId,
    verses,
  ]);

  const restoreAudioPosition = useCallback(() => {
    if (!isPlayingInThisSurah || targetAyahId != null) return undefined;
    const index = verses.findIndex(
      (verse) =>
        verse.ayah === playingId &&
        (!para || verse.surah === playingSurahId),
    );
    if (index < 0) return undefined;

    const firstRetry = setTimeout(
      () => scrollToVerse(index, AUDIO_FOCUS_VIEW_POSITION, false),
      80,
    );
    const secondRetry = setTimeout(
      () => scrollToVerse(index, AUDIO_FOCUS_VIEW_POSITION, true),
      320,
    );
    return () => {
      clearTimeout(firstRetry);
      clearTimeout(secondRetry);
    };
  }, [
    isPlayingInThisSurah,
    para,
    playingId,
    playingSurahId,
    scrollToVerse,
    targetAyahId,
    verses,
  ]);

  useFocusEffect(
    useCallback(() => restoreAudioPosition(), [restoreAudioPosition]),
  );

  useEffect(() => {
    let cleanup = null;
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      cleanup?.();
      cleanup = restoreAudioPosition();
    });
    return () => {
      cleanup?.();
      subscription.remove();
    };
  }, [restoreAudioPosition]);

  // Surface download / playback errors
  useEffect(() => {
    if (errorMsg) {
      if (errorMsg === "OFFLINE") {
        showAlert(
          t("No internet connection") || "No internet connection",
          t("Connect to the internet to download or play Quran audio") ||
            "Connect to the internet to download or play Quran audio",
        );
      } else {
        showToast?.(errorMsg) ?? showAlert(t("Error"), errorMsg);
      }
    }
  }, [errorMsg, showAlert, showToast, t]);

  const targetAyahIndex = useMemo(() => {
    if (targetAyahId === null) return -1;
    return verses.findIndex(
      (verse) =>
        verse.ayah === targetAyahId &&
        (!para || verse.surah === targetSurahId),
    );
  }, [para, targetAyahId, targetSurahId, verses]);

  const clearHighlight = useCallback(() => {
    if (isMounted.current) setHighlightedAyahId(null);
  }, []);

  useEffect(() => {
    if (targetAyahIndex < 0) return;

    const timer = setTimeout(() => {
      if (!isMounted.current) return;
      scrollToVerse(targetAyahIndex, 0.28, false);

      setHighlightedAyahId(verses[targetAyahIndex]?.id ?? null);
      highlightProgress.value = 0;
      highlightProgress.value = withSequence(
        withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
      );
    }, 120);

    scrollRetryTimer.current = setTimeout(() => {
      if (!isMounted.current) return;
      scrollToVerse(targetAyahIndex, 0.28, true);
    }, 420);

    const clearTimer = setTimeout(() => {
      runOnJS(clearHighlight)();
    }, 2600);

    return () => {
      clearTimeout(timer);
      clearTimeout(clearTimer);
      if (scrollRetryTimer.current) clearTimeout(scrollRetryTimer.current);
      cancelAnimation(highlightProgress);
    };
  }, [
    clearHighlight,
    highlightProgress,
    scrollToVerse,
    targetAyahId,
    targetAyahIndex,
    verses,
  ]);

  const translationMap = useMemo(() => {
    const map = new Map();
    if (surahId <= 0) return map;
    const data = getTranslationData(translationLanguage);
    for (const v of data) {
      if (para || v.surah === surahId) map.set(v.id, v.verse);
    }
    return map;
  }, [para, surahId, translationLanguage]);

  const isPashtoTranslation =
    translationLanguage === "pashto" || translationLanguage === "pa";
  const isRtlTranslationLanguage =
    translationLanguage === "pashto" ||
    translationLanguage === "pa" ||
    translationLanguage === "dari";

  const tafseerByAyah = useMemo(() => {
    if (!isPashtoTranslation || surahId <= 0) return new Map();
    const surahIds = para
      ? [...new Set(verses.map((verse) => verse.surah))]
      : [surahId];
    return new Map(
      surahIds.flatMap((id) =>
        (getPashtoTafseerForSurah(id) || []).map((item) => [
          `${id}:${item.ayah}`,
          item.text,
        ]),
      ),
    );
  }, [isPashtoTranslation, para, surahId, verses]);

  const toggleTafseer = useCallback((verseId) => {
    setExpandedTafseerIds((prev) => {
      const next = new Set(prev);
      if (next.has(verseId)) next.delete(verseId);
      else next.add(verseId);
      return next;
    });
  }, []);

  const quranLanguageOptions = useMemo(
    () => [
      { label: t("English"), value: "english" },
      { label: t("Pashto"), value: "pashto" },
      { label: t("Dari"), value: "dari" },
    ],
    [t],
  );

  const currentIndex = para
    ? para.juz - 1
    : surahId > 0
      ? surahId - 1
      : -1;
  const canGoPrev = currentIndex > 0;
  const canGoNext = para
    ? currentIndex < PARA_LIST.length - 1
    : currentIndex >= 0 && currentIndex < SURAH_LIST.length - 1;

  const goToSurah = useCallback(
    (index) => {
      const target = para ? PARA_LIST[index] : SURAH_LIST[index];
      if (!target) return;
      if (para) {
        if (!getSurahByIndex(target.start.surah)) return;
        navigation.setParams({
          paraId: String(target.juz),
          surahId: undefined,
          surahName: undefined,
          ayahId: undefined,
          verseId: undefined,
        });
        return;
      }
      navigation.setParams({
        surahId: String(target.index),
        surahName: target.name,
        surahTname: target.tname,
        surahType: target.type,
        verseCount: String(target.ayas),
        ayahId: undefined,
      });
    },
    [navigation, para],
  );

  const handlePrev = useCallback(() => {
    if (canGoPrev) goToSurah(currentIndex - 1);
  }, [canGoPrev, currentIndex, goToSurah]);

  const handleNext = useCallback(() => {
    if (canGoNext) goToSurah(currentIndex + 1);
  }, [canGoNext, currentIndex, goToSurah]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  }, [router]);

  const handlePins = useCallback(() => setPinsVisible(true), []);
  const handleTranslate = useCallback(() => setPickerVisible(true), []);
  const toggleTajweed = useCallback(() => {
    setShowTajweed((prev) => {
      const next = !prev;
      AsyncStorage.setItem(
        "surah_details_tajweed_visibility",
        String(next),
      ).catch(() => {});
      if (!next) {
        setSelectedTajweedRule(null);
        setTajweedGuideExpanded(false);
      }
      return next;
    });
  }, []);

  const dismissTajweedInfo = useCallback(() => {
    setSelectedTajweedRule(null);
  }, []);

  const openTajweedRuleInfo = useCallback((rule) => {
    if (!rule) return;
    setSelectedTajweedRule(rule);
    setTajweedGuideExpanded(true);
  }, []);

  const toggleTajweedGuide = useCallback(
    () => setTajweedGuideExpanded((expanded) => !expanded),
    [],
  );

  const handleFlingLeft = useCallback(
    ({ nativeEvent }) => {
      if (nativeEvent.state !== State.ACTIVE) return;
      if (!canGoNext) return;
      safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
      handleNext();
    },
    [canGoNext, handleNext],
  );

  const handleFlingRight = useCallback(
    ({ nativeEvent }) => {
      if (nativeEvent.state !== State.ACTIVE) return;
      if (!canGoPrev) return;
      safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
      handlePrev();
    },
    [canGoPrev, handlePrev],
  );

  const handleLongPress = useCallback(
    async (verse) => {
      try {
        const existing =
          JSON.parse((await AsyncStorage.getItem("bookmarks")) || "[]") || [];
        const isBookmarked = existing.some((b) => b.id === verse.id);
        if (!isMounted.current) return;
        safeHaptic(() => Haptics.selectionAsync());
        const actionSurah = getSurahByIndex(verse.surah);
        setActionVerse({
          ...verse,
          surahName: actionSurah?.name || surah?.name,
          surahTname: actionSurah?.tname || surah?.tname,
        });
        setActionIsBookmarked(isBookmarked);
      } catch {
        showAlert(t("Error"), t("Failed to load bookmark status"));
      }
    },
    [surah, showAlert, t],
  );

  const savePins = useCallback(
    (nextPins) => {
      setPins(nextPins);
      const key = getPinsStorageKey();
      if (key) {
        AsyncStorage.setItem(key, JSON.stringify(nextPins)).catch(() => {});
      }
    },
    [getPinsStorageKey],
  );

  const toggleVersePin = useCallback(
    (verse, index) => {
      const isPinned = pins.some((p) => p.id === verse.id);
      const next = isPinned
        ? pins.filter((p) => p.id !== verse.id)
        : [
            ...pins,
            { id: verse.id, index, ayah: verse.ayah, surah: verse.surah },
          ];
      savePins(next);
    },
    [pins, savePins],
  );

  const goToVersePin = useCallback(
    (pin) => {
      const index = verses.findIndex(
        (verse) =>
          verse.id === pin.id ||
          (!para && verse.ayah === pin.ayah),
      );
      if (index >= 0) scrollToVerse(index, 0.28, true);
      setPinsVisible(false);
    },
    [para, scrollToVerse, verses],
  );

  const pinnedVerseIds = useMemo(() => new Set(pins.map((p) => p.id)), [pins]);
  const pinnedLabel = t("Pinned");
  const translationFallback = t("Translation not available");

  const pinOptions = useMemo(
    () =>
      pins.map((pin) => ({
        label: `${para ? `${getSurahByIndex(pin.surah)?.tname || ""} ` : ""}${t("Ayah")} ${pin.ayah}`,
        value: String(pin.id),
        icon: "pin",
        onPress: () => goToVersePin(pin),
        secondaryAction: {
          label: t("Remove pin"),
          icon: "pin-off-outline",
          onPress: () => savePins(pins.filter((item) => item.id !== pin.id)),
        },
      })),
    [goToVersePin, para, pins, savePins, t],
  );

  const verseActionOptions = useMemo(() => {
    if (!actionVerse) return [];
    const message = `${actionVerse.verse}\n\n${actionVerse.translationVerse}`;
    const isPinned = pinnedVerseIds.has(actionVerse.id);

    return [
      {
        label: actionIsBookmarked ? t("Already Bookmarked") : t("Bookmark"),
        value: "bookmark",
        icon: "bookmark-outline",
        disabled: actionIsBookmarked,
        onPress: async () => {
          try {
            const existing =
              JSON.parse((await AsyncStorage.getItem("bookmarks")) || "[]") ||
              [];
            const bookmark = {
              ...actionVerse,
              surahName: actionVerse.surahName || surah?.name,
              surahNumber: actionVerse.surah || surahId,
              ayahNumber: actionVerse.ayah,
              createdAt: Date.now(),
            };
            await AsyncStorage.setItem(
              "bookmarks",
              JSON.stringify([...existing, bookmark]),
            );
            setActionVerse(null);
            safeHaptic(() =>
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              ),
            );
            showToast(t("Bookmarked"));
          } catch {
            showAlert(t("Error"), t("Failed to save bookmark"));
          }
        },
      },
      {
        label: t("Copy"),
        value: "copy",
        icon: "content-copy",
        onPress: async () => {
          try {
            await Clipboard.setStringAsync(message);
            setActionVerse(null);
            safeHaptic(() =>
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
            );
            showToast(t("Copied to Clipboard"));
          } catch {
            showAlert(t("Error"), t("Failed to copy"));
          }
        },
      },
      {
        label: t("Share"),
        value: "share",
        icon: "share-variant",
        onPress: () => {
          setActionVerse(null);
          Share.share({ message }).catch(() => {});
          showToast(t("Shared"));
        },
      },
      {
        label: isPinned ? t("Remove pin") : t("Pin this location"),
        value: "pin",
        icon: isPinned ? "pin-off-outline" : "pin-outline",
        onPress: () => {
          const nextPinned = !pinnedVerseIds.has(actionVerse.id);
          toggleVersePin(actionVerse, actionVerse.index);
          setActionVerse(null);
          safeHaptic(() => Haptics.selectionAsync());
          showToast(nextPinned ? t("Pinned") : t("Pin removed"));
        },
      },
    ];
  }, [
    actionIsBookmarked,
    actionVerse,
    pinnedVerseIds,
    surah,
    showAlert,
    showToast,
    surahId,
    t,
    toggleVersePin,
  ]);

  const renderItem = useCallback(
    ({ item, index }) => {
      if (!item || typeof item.ayah !== "number") return null;

      const rawTranslation = translationMap.get(item.id);
      const translationVerse = rawTranslation || translationFallback;
      const isFallbackTranslation = !rawTranslation;
      const rowAudioIsActive =
        !para || audioPlayer.registeredSurahId === item.surah;
      const isItemPlaying =
        playingSurahId === item.surah && playingId === item.ayah;
      const isItemDownloaded =
        Boolean(readerDownloadedIds?.has(item.id));
      const sizeBytes = rowAudioIsActive ? sizeMap.get(item.ayah) : null;
      const dlProgress = rowAudioIsActive
        ? downloadProgressMap.get(item.ayah)
        : null;
      const downloadItem = (ayah) =>
        downloadReaderVerse(item.surah, ayah);
      const playItem = para
        ? (ayah) => {
            markVersePlayed(item.surah, ayah);
            return audioPlayer.playVerseForSurah(item.surah, ayah);
          }
        : (ayah) => {
            markVersePlayed(surahId, ayah);
            return playVerse(ayah);
          };

      return (
        <>
          {para &&
          (index === 0 || verses[index - 1]?.surah !== item.surah) ? (
            <View
              style={[
                styles.paraSurahDivider,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.paraSurahArabic, { color: colors.text }]}>
                {getSurahByIndex(item.surah)?.name}
              </Text>
              <Text
                style={[
                  styles.paraSurahTransliteration,
                  { color: colors.secondary },
                ]}
              >
                {getSurahByIndex(item.surah)?.tname}
              </Text>
            </View>
          ) : null}
          <VerseItem
            item={item}
            index={index}
            arabicFontSize={arabicFontSize}
            arabicFontFamily={arabicFontFamily}
            translationFontSize={translationFontSize}
            translationFontFamily={translationFontFamily}
            translationLineHeight={translationLineHeight}
            showArabic={showArabic}
            showTranslation={showTranslation}
            showTafseer={showTafseer}
            translationVerse={translationVerse}
            isFallbackTranslation={isFallbackTranslation}
            tafseerText={tafseerByAyah.get(`${item.surah}:${item.ayah}`)}
            isPashtoTranslation={isPashtoTranslation}
            isRtlText={isRtlTranslationLanguage}
            isTafseerExpanded={expandedTafseerIds.has(item.id)}
            onToggleTafseer={toggleTafseer}
            isHighlighted={highlightedAyahId === item.id}
            isPinned={pinnedVerseIds.has(item.id)}
            highlightProgress={highlightProgress}
            colors={colors}
            showTajweed={showTajweed}
            pinnedLabel={pinnedLabel}
            onLongPress={handleLongPress}
            onRulePress={openTajweedRuleInfo}
            translationLanguage={translationLanguage}
            surahId={item.surah}
            isAudioDownloaded={isItemDownloaded}
            isAudioPlaying={isItemPlaying}
            isAudioDownloading={
              rowAudioIsActive && downloadingId === item.ayah
            }
            audioDurationSec={
              rowAudioIsActive ? durationMap.get(item.ayah) || 0 : 0
            }
            audioSizeLabel={sizeBytes ? formatBytes(sizeBytes) : null}
            audioDownloadProgress={
              typeof dlProgress === "number" ? dlProgress : 0
            }
            audioAccessibilityLabel={`${isItemPlaying ? labels.pauseAudioForAyah : isItemDownloaded ? labels.playAudioForAyah : labels.downloadAudioForAyah} ${item.ayah}`}
            onAudioDownload={downloadItem}
            onAudioPlay={playItem}
            onAudioPause={pauseVerse}
          />
        </>
      );
    },
    [
      translationMap,
      translationFallback,
      highlightedAyahId,
      pinnedVerseIds,
      showTajweed,
      highlightProgress,
      colors,
      labels,
      translationLanguage,
      pinnedLabel,
      handleLongPress,
      tafseerByAyah,
      isPashtoTranslation,
      isRtlTranslationLanguage,
      expandedTafseerIds,
      toggleTafseer,
      para,
      audioPlayer,
      downloadReaderVerse,
      readerDownloadedIds,
      playingId,
      playingSurahId,
      downloadingId,
      verses,
      durationMap,
      sizeMap,
      downloadProgressMap,
      playVerse,
      pauseVerse,
      openTajweedRuleInfo,
      arabicFontSize,
      arabicFontFamily,
      translationFontSize,
      translationFontFamily,
      translationLineHeight,
      showArabic,
      showTranslation,
      showTafseer,
      markVersePlayed,
      surahId,
    ],
  );

  const keyExtractor = useCallback((item) => String(item.id), []);

  const updateScrollTopVisibility = useCallback((offsetY) => {
    const shouldShow = offsetY > 420;
    if (shouldShow !== showScrollTopRef.current) {
      showScrollTopRef.current = shouldShow;
      setShowScrollTop(shouldShow);
    }
  }, []);

  const onScroll = useCallback(
    (event) => {
      const offsetY = event.nativeEvent.contentOffset.y || 0;
      if (offsetY > 24) hasUserScrolledRef.current = true;
      updateScrollTopVisibility(offsetY);
    },
    [updateScrollTopVisibility],
  );

  const viewabilityConfig = useMemo(
    () => ({
      itemVisiblePercentThreshold: 50,
      minimumViewTime: 80,
    }),
    [],
  );

  const handleViewableItemsChanged = useCallback(
    ({ viewableItems }) => {
      if (!viewableItems || viewableItems.length === 0) return;

      let topIndex = Infinity;
      for (const v of viewableItems) {
        if (typeof v.index === "number" && v.index < topIndex) {
          topIndex = v.index;
        }
      }
      if (!Number.isFinite(topIndex)) return;

      currentTopIndexRef.current = topIndex;
      const topVerse = verses[topIndex];
      if (topVerse?.surah && topVerse?.ayah) {
        markVerseRead(topVerse.surah, topVerse.ayah);
      }
      if (
        para &&
        topVerse &&
        lastAudioSectionRef.current !== topVerse.surah
      ) {
        lastAudioSectionRef.current = topVerse.surah;
        registerSurah(topVerse.surah);
      }

      // Initial list measurement starts at the top. Do not overwrite a saved
      // reading position until the user has actually scrolled this reader.
      if (!hasUserScrolledRef.current && topIndex <= 2) return;

      const key = getScrollStorageKey();
      if (!key) return;
      if (lastSavedIndexRef.current === topIndex) return;

      if (indexSaveTimer.current) clearTimeout(indexSaveTimer.current);
      indexSaveTimer.current = setTimeout(async () => {
        lastSavedIndexRef.current = topIndex;
        try {
          const verse = verses[topIndex];
          const ayah = verse?.ayah ?? null;
          await AsyncStorage.setItem(
            key,
            JSON.stringify({ index: topIndex, ayah, verseId: verse?.id }),
          );
        } catch {}
      }, 450);
    },
    [getScrollStorageKey, markVerseRead, para, registerSurah, verses],
  );

  const scrollToTop = useCallback(() => {
    safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    listRef.current?.scrollToOffset?.({ offset: 0, animated: true });
  }, []);

  const goToLastRead = useCallback(() => {
    const savedAyahIndex = verses.findIndex(
      (verse) =>
        (lastReadVerseId != null && verse.id === lastReadVerseId) ||
        (lastReadVerseId == null &&
          verse.ayah === lastReadAyah &&
          (!para || verse.surah === surahId)),
    );
    const targetIndex = savedAyahIndex >= 0 ? savedAyahIndex : lastReadIndex;
    if (targetIndex == null) return;
    if (targetIndex >= verses.length) {
      setShowLastReadBtn(false);
      return;
    }
    safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    scrollToVerse(targetIndex, 0.12, true);
    setShowLastReadBtn(false);
  }, [
    lastReadAyah,
    lastReadIndex,
    lastReadVerseId,
    para,
    scrollToVerse,
    surahId,
    verses,
  ]);

  const currentPlayingAyah = isPlayingInThisSurah ? playingId : null;
  const displayedLastPlayedAyah = currentPlayingAyah ?? lastPlayedAyah;
  const displayedLastPlayedSurah = isPlayingInThisSurah
    ? playingSurahId
    : lastPlayedSurah;

  const playLastPlayedAyah = useCallback(() => {
    const ayahToPlay = displayedLastPlayedAyah;
    if (ayahToPlay == null) return;
    markVersePlayed(
      para ? displayedLastPlayedSurah : surahId,
      ayahToPlay,
    );
    safeHaptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
    if (para && displayedLastPlayedSurah != null) {
      audioPlayer.playVerseForSurah(displayedLastPlayedSurah, ayahToPlay);
    } else {
      playVerse(ayahToPlay);
    }
  }, [
    audioPlayer,
    displayedLastPlayedAyah,
    displayedLastPlayedSurah,
    markVersePlayed,
    para,
    playVerse,
    surahId,
  ]);

  const listTopPadding = insets.top + 8 + HEADER_EXPANDED + 14;
  const listContentContainerStyle = useMemo(
    () => [
      styles.listContent,
      {
        paddingTop: audioPlayerVisible ? listTopPadding + 110 : listTopPadding,
        paddingBottom: insets.bottom + 72,
      },
    ],
    [audioPlayerVisible, insets.bottom, listTopPadding],
  );
  const listSharedValues = useMemo(
    () => ({ scrollOffset: scrollY }),
    [scrollY],
  );

  const listExtraData = useMemo(
    () =>
      `${readerKey}|${audioPlayer.registeredSurahId}|${paraBulkDownload.progress.toFixed(2)}|${translationLanguage}|${highlightedAyahId ?? ""}|${pins.length}|${expandedTafseerIds.size}|${readerDownloadedCount}|${playingId ?? ""}|${expandedId ?? ""}|${downloadingId ?? ""}|${bulkProgress.toFixed(2)}|${singleDownloadMetrics?.bytesWritten ?? ""}|${bulkDownloadedBytes}|${showTajweed ? 1 : 0}|${showArabic ? 1 : 0}|${showTranslation ? 1 : 0}|${showTafseer ? 1 : 0}|${arabicFontSize}|${arabicFontFamily}|${translationFontSize}|${translationFontFamily}|${translationLineHeight}`,
    [
      readerKey,
      audioPlayer.registeredSurahId,
      paraBulkDownload.progress,
      translationLanguage,
      highlightedAyahId,
      pins.length,
      expandedTafseerIds.size,
      readerDownloadedCount,
      playingId,
      expandedId,
      downloadingId,
      bulkProgress,
      singleDownloadMetrics?.bytesWritten,
      bulkDownloadedBytes,
      showTajweed,
      showArabic,
      showTranslation,
      showTafseer,
      arabicFontSize,
      arabicFontFamily,
      translationFontSize,
      translationFontFamily,
      translationLineHeight,
    ],
  );

  const surahTajweedRules = useMemo(() => {
    if (!showTajweed || !verses.length) return [];

    const deduped = new Map();
    for (const verse of verses) {
      const annotations = getTajweedAnnotationsForAyah(verse.surah, verse.ayah);
      for (const annotation of annotations) {
        const rule = String(annotation?.rule || "");
        if (!rule || rule === "default" || rule === "plain") continue;
        if (deduped.has(rule)) continue;

        const style = getTajweedStyleForRule(rule, colors, translationLanguage);
        deduped.set(rule, {
          rule,
          label: style.label || rule.replace(/_/g, " "),
          color: style.color,
          backgroundColor: style.backgroundColor,
          borderColor: style.borderColor,
          description: style.description || "Tajweed rule",
        });
      }
    }

    return Array.from(deduped.values()    );
  }, [colors, showTajweed, translationLanguage, verses]);

  const activeTajweedRuleMeta = useMemo(() => {
    if (!selectedTajweedRule) return null;

    const found = surahTajweedRules.find(
      (rule) => rule.rule === selectedTajweedRule,
    );
    if (found) return found;

    const style = getTajweedStyleForRule(
      selectedTajweedRule,
      colors,
      translationLanguage,
    );
    return {
      ...style,
      rule: selectedTajweedRule,
      label: style.label || selectedTajweedRule.replace(/_/g, " "),
      description:
        style.description ||
        "This tajweed rule is highlighted in the recitation.",
    };
  }, [colors, selectedTajweedRule, surahTajweedRules, translationLanguage]);

  const ListHeader = useMemo(
    () => (
      <>
        {para ? (
          <View
            style={[
              styles.paraRangeBanner,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.paraRangeText, { color: colors.secondary }]}>
              {`${getSurahByIndex(para.start.surah)?.tname} ${para.start.ayah}  –  ${getSurahByIndex(para.end.surah)?.tname} ${para.end.ayah}`}
            </Text>
          </View>
        ) : null}
        <TajweedGuide
          colors={colors}
          rules={surahTajweedRules}
          showTajweed={showTajweed}
          expanded={tajweedGuideExpanded}
          onToggle={toggleTajweedGuide}
          onSelectRule={openTajweedRuleInfo}
          selectedRule={selectedTajweedRule}
          t={t}
        />
        <SurahAudioToolbar
          totalVerses={verses.length}
          downloadedCount={readerDownloadedCount}
          isDownloadingAll={
            para ? paraBulkDownload.isDownloading : isDownloadingAll
          }
          isPausedDownloadAll={
            para ? paraBulkDownload.isPaused : bulkPaused
          }
          progress={para ? paraBulkDownload.progress : bulkProgress}
          activeDownloads={
            para ? paraBulkDownload.activeDownloads : bulkActiveDownloads
          }
          singleProgress={downloadProgressMap.get(downloadingId) || 0}
          singleDownloadMetrics={singleDownloadMetrics}
          bulkDownloadedBytes={
            para ? paraBulkDownload.downloadedBytes : bulkDownloadedBytes
          }
          bulkTotalBytes={para ? null : bulkTotalBytes}
          failedCount={para ? paraBulkDownload.failedCount : bulkFailedCount}
          totalBytesLabel={para ? null : totalBytesLabel}
          colors={colors}
          labels={labels}
          onDownloadAll={downloadAllForReader}
          onPauseDownloadAll={pauseReaderDownloadAll}
          onResumeDownloadAll={resumeReaderDownloadAll}
          onCancelDownloadAll={cancelReaderDownloadAll}
        />
      </>
    ),
    [
      verses.length,
      readerDownloadedCount,
      isDownloadingAll,
      bulkPaused,
      bulkProgress,
      bulkActiveDownloads,
      singleDownloadMetrics,
      bulkDownloadedBytes,
      bulkTotalBytes,
      bulkFailedCount,
      totalBytesLabel,
      colors,
      labels,
      showTajweed,
      tajweedGuideExpanded,
      surahTajweedRules,
      selectedTajweedRule,
      toggleTajweedGuide,
      openTajweedRuleInfo,
      t,
      para,
      downloadAllForReader,
      pauseReaderDownloadAll,
      resumeReaderDownloadAll,
      cancelReaderDownloadAll,
      paraBulkDownload,
      downloadProgressMap,
      downloadingId,
    ],
  );

  if (!tajweedPreferenceLoaded) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (!surah) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Icon source="alert-circle-outline" size={40} color={colors.error} />
        <Text style={[styles.errorText, { color: colors.error }]}>
          {t(rawParaId != null ? "No verses found" : "Invalid Surah")}
        </Text>
        <Pressable
          onPress={handleBack}
          style={({ pressed }) => [
            styles.errorAction,
            pressed && { opacity: 0.7 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t("Go back")}
        >
          <Text style={[styles.errorActionText, { color: colors.accent }]}>
            {t("Go back")}
          </Text>
        </Pressable>
      </View>
    );
  }

  if (verses.length === 0) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Icon source="book-alert-outline" size={40} color={colors.secondary} />
        <Text style={[styles.errorText, { color: colors.error }]}>
          {t("No verses found")}
        </Text>
      </View>
    );
  }

  return (
    <Animated.View
      entering={motionEntering("fadeUp", 0)}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar
        barStyle={theme.dark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />

      <FloatingPillHeader
        surah={surah}
        canGoPrev={canGoPrev}
        canGoNext={canGoNext}
        onPrev={handlePrev}
        onNext={handleNext}
        onPins={handlePins}
        onTranslate={handleTranslate}
        onReaderSettings={() => setReaderSettingsVisible(true)}
        onBack={handleBack}
        colors={colors}
        labels={labels}
        scrollY={scrollY}
        menuVisible={headerMenuVisible}
        setMenuVisible={setHeaderMenuVisible}
      />

      <FlingGestureHandler
        direction={Directions.LEFT}
        onHandlerStateChange={handleFlingLeft}
      >
        <FlingGestureHandler
          direction={Directions.RIGHT}
          onHandlerStateChange={handleFlingRight}
        >
          <View style={styles.listFlex}>
            <AnimatedLegendList
              key={readerKey}
              ref={listRef}
              extraData={listExtraData}
              data={verses}
              renderItem={renderItem}
              keyExtractor={keyExtractor}
              ListHeaderComponent={ListHeader}
              recycleItems
              estimatedItemSize={300}
              drawDistance={1200}
              showsVerticalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={32}
              onViewableItemsChanged={handleViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              contentContainerStyle={listContentContainerStyle}
              maintainVisibleContentPosition
              sharedValues={listSharedValues}
            />
          </View>
        </FlingGestureHandler>
      </FlingGestureHandler>

      {showScrollTop && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(110)}
          style={[styles.scrollTopWrapper, { bottom: insets.bottom + 24 }]}
        >
          <Pressable
            style={({ pressed }) => [
              styles.scrollTopBtn,
              {
                backgroundColor: colors.primary,
                shadowColor: colors.primary,
                opacity: pressed ? 0.9 : 1,
                transform: [{ scale: pressed ? 0.94 : 1 }],
              },
            ]}
            onPress={scrollToTop}
            accessibilityRole="button"
            accessibilityLabel={t("Scroll to top")}
          >
            <Icon source="arrow-up" size={22} color={colors.surface} />
          </Pressable>
        </Animated.View>
      )}

      {(showLastReadBtn && lastReadIndex != null) ||
      (showLastPlayedBtn && displayedLastPlayedAyah != null) ? (
        <Animated.View
          entering={FadeInDown.duration(220).easing(Easing.out(Easing.cubic))}
          style={[styles.resumeActionsWrapper, { bottom: insets.bottom + 22 }]}
          pointerEvents="box-none"
        >
          <View style={styles.resumeActionsRow}>
            {showLastReadBtn && lastReadIndex != null && (
              <Pressable
                onPress={goToLastRead}
                style={({ pressed }) => [
                  styles.resumeActionBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: withAlpha(colors.accent, 0.35),
                    shadowColor: colors.shadow,
                    opacity: pressed ? 0.92 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${t("Continue reading") || "Continue reading"} ${lastReadAyah != null ? `${t("Ayah")} ${lastReadAyah}` : ""}`}
              >
                <Icon
                  source="bookmark-outline"
                  size={17}
                  color={colors.accent}
                />
                <Text
                  style={[styles.resumeActionText, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {t("Continue reading") || "Continue reading"}
                  {lastReadAyah != null
                    ? ` · ${t("Ayah")} ${lastReadAyah}`
                    : ""}
                </Text>
              </Pressable>
            )}

            {showLastPlayedBtn && displayedLastPlayedAyah != null && (
              <Pressable
                onPress={playLastPlayedAyah}
                style={({ pressed }) => [
                  styles.resumeActionBtn,
                  {
                    backgroundColor: colors.accent,
                    borderColor: colors.accent,
                    shadowColor: colors.accent,
                    opacity: pressed ? 0.9 : 1,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${t("Play last played ayah") || "Play last played ayah"} ${displayedLastPlayedAyah}`}
              >
                <Icon source="play-circle-outline" size={18} color="#fff" />
                <Text
                  style={[styles.resumeActionText, { color: "#fff" }]}
                  numberOfLines={1}
                >
                  {t("Play last played ayah") || "Play last played ayah"} ·{" "}
                  {t("Ayah")} {displayedLastPlayedAyah}
                </Text>
              </Pressable>
            )}
          </View>
        </Animated.View>
      ) : null}

      <QuranReaderSettingsModal
        key={readerSettingsVisible ? "reader-settings-open" : "reader-settings-closed"}
        visible={readerSettingsVisible}
        onClose={() => setReaderSettingsVisible(false)}
        showTajweed={showTajweed}
        onToggleTajweed={toggleTajweed}
      />

      <FloatingLanguagePickerModal
        visible={pickerVisible}
        title={t("Select Quran translation language")}
        options={quranLanguageOptions}
        selectedValue={translationLanguage}
        onSelect={setTranslationLanguage}
        onClose={() => setPickerVisible(false)}
        theme={theme}
      />

      <GeneralModal
        visible={showTajweed && Boolean(activeTajweedRuleMeta)}
        title={activeTajweedRuleMeta?.label || t("Tajweed rule")}
        description={activeTajweedRuleMeta?.description}
        writingDirection={isRtlTranslationLanguage ? "rtl" : "ltr"}
        onClose={dismissTajweedInfo}
      >
        {activeTajweedRuleMeta ? (
          <View
            style={[
              styles.tajweedRuleHint,
              {
                backgroundColor: activeTajweedRuleMeta.backgroundColor,
                borderColor:
                  activeTajweedRuleMeta.borderColor || colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.tajweedGuideDot,
                { backgroundColor: activeTajweedRuleMeta.color },
              ]}
            />
            <Text
              style={[
                styles.tajweedRuleHintText,
                {
                  color: colors.text,
                  textAlign: isRtlTranslationLanguage ? "right" : "left",
                  writingDirection: isRtlTranslationLanguage ? "rtl" : "ltr",
                },
              ]}
            >
              {t("Find this color in the Arabic text") ||
                "Find this color in the Arabic text"}
            </Text>
          </View>
        ) : null}
      </GeneralModal>

      <GeneralModal
        visible={Boolean(actionVerse)}
        title={
          actionIsBookmarked ? t("Already Bookmarked") : t("Choose an action")
        }
        description={
          actionVerse
            ? `${actionVerse.verse}\n\n${actionVerse.translationVerse}`
            : undefined
        }
        writingDirection={isRtlTranslationLanguage ? "rtl" : "ltr"}
        options={verseActionOptions}
        onClose={() => setActionVerse(null)}
      />

      <GeneralModal
        visible={pinsVisible}
        title={t("Pinned locations")}
        description={pins.length === 0 ? t("No pins yet") : undefined}
        writingDirection={isRtlTranslationLanguage ? "rtl" : "ltr"}
        options={pinOptions}
        onClose={() => setPinsVisible(false)}
      />
    </Animated.View>
  );
};

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SurahDetails />
    </GestureHandlerRootView>
  );
}

// ====================== STYLES ======================
const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flex: 1 },
  listFlex: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
    gap: 10,
  },
  errorAction: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  errorActionText: {
    fontWeight: "600",
    fontSize: 15,
  },

  pillHeaderWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  pillScroll: {
    width: "100%",
    maxWidth: 600,
  },
  pillScrollContent: {
    paddingHorizontal: 2,
    paddingVertical: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  pillRow: {
    width: "auto",
    minWidth: "100%",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 2,
  },
  miniPill: {
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  miniPillContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  miniPillLabel: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.16,
  },

  titleCapsuleWrapper: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 74,
    maxWidth: 180,
    marginHorizontal: 2,
  },
  titleCapsuleInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 40,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  pillArabic: {
    fontSize: 16.5,
    fontWeight: "700",
    fontFamily: "KFGQPC Uthmanic Script HAFS Regular",
    flexShrink: 1,
    textAlign: "center",
    letterSpacing: 0.12,
  },
  secondaryActionWrapper: {
    flexShrink: 0,
  },

  // Global Audio Player
  globalPlayerContainer: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 19,
    maxWidth: 580,
    alignSelf: "center",
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 8,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.16,
        shadowRadius: 10,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  globalPlayerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 4,
  },
  globalPlayerAyahTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  globalPlayerAyahText: {
    fontSize: 12,
    fontWeight: "700",
  },
  globalPlayerReciter: {
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  globalPlayerTopRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  globalPlayerTime: {
    fontSize: 11.5,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  globalPlayerCloseBtn: {
    width: 26,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  globalPlayerDlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginVertical: 6,
  },
  globalPlayerTrackBg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  globalPlayerDlFill: {
    height: 4,
    borderRadius: 2,
  },
  globalPlayerDlPct: {
    fontSize: 11,
    fontWeight: "700",
    minWidth: 32,
    textAlign: "right",
  },
  seekTrack: {
    height: 22,
    justifyContent: "center",
    marginVertical: 2,
  },
  seekTrackBg: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 3.5,
    borderRadius: 2,
  },
  seekFill: {
    position: "absolute",
    left: 0,
    height: 3.5,
    borderRadius: 2,
  },
  seekThumb: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
    marginLeft: -6,
    borderWidth: 2,
    top: 5,
  },
  globalPlayerControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 22,
    marginTop: 2,
  },
  globalPlayerControlBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  globalPlayerPlayBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  tajweedGuideCard: {
    marginTop: 10,
    marginBottom: 12,
    padding: 12,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
    }),
  },
  tajweedGuideHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 42,
  },
  tajweedGuideIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tajweedGuideHeading: {
    flex: 1,
    gap: 3,
  },
  tajweedGuideTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  tajweedGuideHint: {
    fontSize: 11,
    lineHeight: 15,
  },
  tajweedGuideCount: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tajweedGuideCountText: {
    fontSize: 12,
    fontWeight: "700",
  },
  tajweedGuideRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 8,
    paddingTop: 12,
    paddingBottom: 2,
  },
  tajweedGuideChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tajweedGuideDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  tajweedGuideChipText: {
    fontSize: 11,
    fontWeight: "700",
  },
  tajweedRuleHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginTop: 14,
    padding: 11,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tajweedRuleHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  listContent: {
    paddingHorizontal: 12,
  },
  paraRangeBanner: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  paraRangeText: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  paraSurahDivider: {
    alignItems: "center",
    marginTop: 10,
    marginBottom: 8,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  paraSurahArabic: {
    fontSize: 20,
    fontFamily: "KFGQPC Uthmanic Script HAFS Regular",
    writingDirection: "rtl",
    textAlign: "center",
  },
  paraSurahTransliteration: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },

  scrollTopWrapper: {
    position: "absolute",
    right: 16,
    zIndex: 15,
  },
  scrollTopBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },

  resumeActionsWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 16,
    paddingHorizontal: 12,
  },
  resumeActionsRow: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "center",
    gap: 8,
  },
  resumeActionBtn: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 9,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.14,
        shadowRadius: 10,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  resumeActionText: {
    flexShrink: 1,
    fontSize: 12.5,
    fontWeight: "600",
    textAlign: "center",
  },

  errorText: {
    fontSize: 16,
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 24,
  },
});
