/**
 * Qibla compass screen
 * Expo SDK 58 · React Native · Reanimated · plain JavaScript
 *
 * Architecture:
 *  1. Sensor → JS: Optimized One-Euro filter instantly reacts to fast turns while
 *     retaining absolute stability at rest.
 *  2. UI thread: Frame callback smoothly and instantly follows heading changes.
 *  3. Throttled store updates: Tiny components subscribe efficiently without re-rendering the root.
 *  4. Robust Lifecycle Management: Pauses timers and listeners when backgrounded or unfocused.
 */
import React, {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { motionEntering } from "../../components/AnimationEngine";
import { Icon, Menu, useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import * as Haptics from "expo-haptics";
import {
  Coordinates,
  CalculationMethod,
  HighLatitudeRule,
  Madhab,
  PrayerTimes,
  Prayer,
  Qibla as adhanQibla,
  SunnahTimes,
  PolarCircleResolution,
} from "adhan";
import {
  Observer,
  Body,
  Equator,
  Horizon,
  Illumination,
  MakeTime,
  MoonPhase,
  SearchRiseSet,
} from "astronomy-engine";

/* ───────────────────────────── constants ───────────────────────────── */

const TICKS = Array.from({ length: 72 }, (_, i) => i);

const ALIGN_ENTER_DEG = 8;
const ALIGN_EXIT_DEG = 11;

const HAPTIC_ENTER_DEG = 4;
const HAPTIC_EXIT_DEG = 7;
const HAPTIC_DWELL_MS = 500;
const HAPTIC_MIN_ACCURACY = 2;

const HEADING_UI_INTERVAL_MS = 80;
const DISPLAY_HYSTERESIS_DEG = 0.5;
const NO_HEADING_TIMEOUT_MS = 6000;
const HEADING_FRESHNESS_CHECK_MS = 1000;
const TRUE_HEADING_GRACE_MS = 2000;
const VISUAL_TAU_MS = 45; // Snappier frame interpolation

// Tuned One-Euro filter for zero-lag rotation and zero-jitter rest
const FILTER = {
  minCutoff: 1.6,
  minCutoffLowAccuracy: 0.8,
  beta: 0.18, // High responsiveness during quick phone turns
  derivativeCutoff: 1.5,
};

const LOCATION_TIMEOUT_MS = 15_000;
const CACHED_LOCATION_MAX_AGE_MS = 5 * 60_000;
const FALLBACK_LOCATION_MAX_AGE_MS = 60 * 60_000;
const RESUME_REFRESH_AFTER_MS = 5_000;

const MOON_BUCKET_MS = 15 * 60_000;

const SUN_CHART_WIDTH = 320;
const SUN_CHART_HEIGHT = 110;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const PRAYER_CALCULATION_METHOD = "MuslimWorldLeague";
const PRAYER_MADHAB = Madhab.Shafi;
const PRAYER_SETTINGS_KEY = "qibla_prayer_settings";
const DEFAULT_PRAYER_SETTINGS = {
  calculationMethod: PRAYER_CALCULATION_METHOD,
  madhab: PRAYER_MADHAB,
  highLatitudeRule: "recommended",
  polarCircleResolution: PolarCircleResolution.AqrabBalad,
};

const CALCULATION_METHODS = [
  { value: "MuslimWorldLeague", label: "Muslim World League" },
  { value: "Egyptian", label: "Egyptian General Authority" },
  { value: "Karachi", label: "University of Islamic Sciences, Karachi" },
  { value: "UmmAlQura", label: "Umm Al-Qura, Makkah" },
  { value: "Dubai", label: "Dubai" },
  { value: "MoonsightingCommittee", label: "Moonsighting Committee" },
  { value: "NorthAmerica", label: "ISNA (North America)" },
  { value: "Kuwait", label: "Kuwait" },
  { value: "Qatar", label: "Qatar" },
  { value: "Singapore", label: "Singapore" },
  { value: "Tehran", label: "Tehran" },
  { value: "Turkey", label: "Turkey" },
];

const HIGH_LATITUDE_RULES = [
  { value: "recommended", label: "Recommended for your location" },
  { value: "MiddleOfTheNight", label: "Middle of the night" },
  { value: "SeventhOfTheNight", label: "Seventh of the night" },
  { value: "TwilightAngle", label: "Twilight angle" },
];

const POLAR_CIRCLE_RULES = [
  { value: PolarCircleResolution.AqrabBalad, label: "Nearest valid latitude" },
  { value: PolarCircleResolution.AqrabYaum, label: "Nearest valid day" },
  { value: PolarCircleResolution.Unresolved, label: "Leave unresolved" },
];

const MADHAB_OPTIONS = [
  { value: Madhab.Shafi, label: "Shafi" },
  { value: Madhab.Hanafi, label: "Hanafi" },
];

const COMPASS_POINTS = [
  "N",
  "NNE",
  "NE",
  "ENE",
  "E",
  "ESE",
  "SE",
  "SSE",
  "S",
  "SSW",
  "SW",
  "WSW",
  "W",
  "WNW",
  "NW",
  "NNW",
];
const DEGREE_LABELS = [30, 60, 120, 150, 210, 240, 300, 330];
const CARDINALS = [
  { deg: 0, label: "N", primary: true },
  { deg: 90, label: "E" },
  { deg: 180, label: "S" },
  { deg: 270, label: "W" },
];

const PRAYER_ORDER = [
  { key: "fajr", prayer: Prayer.Fajr, icon: "weather-night" },
  { key: "sunrise", prayer: Prayer.Sunrise, icon: "weather-sunset-up" },
  { key: "dhuhr", prayer: Prayer.Dhuhr, icon: "white-balance-sunny" },
  { key: "asr", prayer: Prayer.Asr, icon: "weather-partly-cloudy" },
  { key: "maghrib", prayer: Prayer.Maghrib, icon: "weather-sunset" },
  { key: "isha", prayer: Prayer.Isha, icon: "moon-waning-crescent" },
];

const MOON_PHASE_LABELS = [
  "New Moon",
  "Waxing Crescent",
  "First Quarter",
  "Waxing Gibbous",
  "Full Moon",
  "Waning Gibbous",
  "Last Quarter",
  "Waning Crescent",
];

const DIAL_LIGHT = {
  face: "#fbfcfc",
  rim: "#e2e8e6",
  tick: "#c9d2cf",
  tickMajor: "#5f6e6a",
  label: "#5f6e6a",
  needle: "#0d9488",
  tail: "#b4beb9",
  gold: "#d97706",
  aligned: "#059669",
  soft: "#ecfdf5",
};
const DIAL_DARK = {
  face: "#0f1615",
  rim: "#24302d",
  tick: "#35413e",
  tickMajor: "#8b9894",
  label: "#8b9894",
  needle: "#2dd4bf",
  tail: "#3d4a46",
  gold: "#f59e0b",
  aligned: "#34d399",
  soft: "#064e3b",
};

const EMPTY_SKY_EVENTS = {
  sunrise: null,
  sunset: null,
  moonrise: null,
  moonset: null,
};
const EMPTY_MOON = {
  moonFraction: null,
  moonLabel: null,
  moonWaxing: true,
  southern: false,
};

/* ───────────────────────────── math helpers ────────────────────────── */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const normalizeDegrees = (d) => {
  "worklet";
  return ((d % 360) + 360) % 360;
};

const shortestSignedDelta = (from, to) => {
  "worklet";
  return ((((to - from) % 360) + 540) % 360) - 180;
};

const stepVisualHeading = (current, target, dtMs) => {
  "worklet";
  const diff = shortestSignedDelta(current, target);
  if (Math.abs(diff) < 0.01) return target;
  const k = 1 - Math.exp(-dtMs / VISUAL_TAU_MS);
  return normalizeDegrees(current + diff * k);
};

export const getQiblaBearing = (latitude, longitude) => {
  return normalizeDegrees(
    adhanQibla(new Coordinates(latitude, longitude)),
  );
};

const cardinalOf = (deg) => COMPASS_POINTS[Math.round(deg / 22.5) % 16];

const getCityName = (place) =>
  place?.city ||
  place?.district ||
  place?.subregion ||
  place?.region ||
  place?.country ||
  null;

const isValidLocation = (coords) =>
  Number.isFinite(coords?.latitude) &&
  coords.latitude >= -90 &&
  coords.latitude <= 90 &&
  Number.isFinite(coords?.longitude) &&
  coords.longitude >= -180 &&
  coords.longitude <= 180;

const isValidDate = (d) => d instanceof Date && !Number.isNaN(d.getTime());

const pad2 = (n) => String(n).padStart(2, "0");

const formatClock = (date, t) => {
  if (!isValidDate(date)) return "––:––";
  const hours = date.getHours();
  const hour12 = hours % 12 || 12;
  const period = t(hours < 12 ? "AM" : "PM");
  return `${hour12}:${pad2(date.getMinutes())} ${period}`;
};

const formatCountdown = (ms) => {
  if (ms == null || ms < 0) return "––:––:––";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
  return `${pad2(m)}:${pad2(s)}`;
};

const moonPhaseLabel = (phaseDeg) =>
  MOON_PHASE_LABELS[
    Math.floor(((normalizeDegrees(phaseDeg) + 22.5) % 360) / 45)
  ];

const prayerLabelKey = (prayer) => {
  switch (prayer) {
    case Prayer.Fajr:
      return "Fajr";
    case Prayer.Sunrise:
      return "Sunrise";
    case Prayer.Dhuhr:
      return "Dhuhr";
    case Prayer.Asr:
      return "Asr";
    case Prayer.Maghrib:
      return "Maghrib";
    case Prayer.Isha:
      return "Isha";
    default:
      return "Prayer";
  }
};

const withTimeout = (promise, ms, message) => {
  let id;
  const timeout = new Promise((_, reject) => {
    id = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(id));
};

const warn = (...args) => {
  if (__DEV__) console.warn(...args);
};

function usePrayerSettings() {
  const [settings, setSettings] = useState(DEFAULT_PRAYER_SETTINGS);
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(PRAYER_SETTINGS_KEY)
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        const next = {
          calculationMethod: CALCULATION_METHODS.some(
            (item) => item.value === saved.calculationMethod,
          )
            ? saved.calculationMethod
            : DEFAULT_PRAYER_SETTINGS.calculationMethod,
          madhab: MADHAB_OPTIONS.some((item) => item.value === saved.madhab)
            ? saved.madhab
            : DEFAULT_PRAYER_SETTINGS.madhab,
          highLatitudeRule: HIGH_LATITUDE_RULES.some(
            (item) => item.value === saved.highLatitudeRule,
          )
            ? saved.highLatitudeRule
            : DEFAULT_PRAYER_SETTINGS.highLatitudeRule,
          polarCircleResolution: POLAR_CIRCLE_RULES.some(
            (item) => item.value === saved.polarCircleResolution,
          )
            ? saved.polarCircleResolution
            : DEFAULT_PRAYER_SETTINGS.polarCircleResolution,
        };
        if (!cancelled) setSettings(next);
      })
      .catch((error) => warn("Failed to load prayer settings:", error))
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || !dirty) return;
    AsyncStorage.setItem(PRAYER_SETTINGS_KEY, JSON.stringify(settings)).catch(
      (error) => warn("Failed to save prayer settings:", error),
    );
  }, [dirty, ready, settings]);

  const updateSetting = useCallback((key, value) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }, []);

  return { settings, updateSetting, ready };
}

/* ───────────────────────────── sky + prayers ───────────────────────── */

function buildPrayerParams(coords, prayerSettings) {
  const factory =
    CalculationMethod[prayerSettings.calculationMethod] ??
    CalculationMethod.MuslimWorldLeague;
  const params = factory();
  params.madhab = prayerSettings.madhab;
  params.highLatitudeRule =
    prayerSettings.highLatitudeRule === "recommended"
      ? HighLatitudeRule.recommended(coords)
      : HighLatitudeRule[prayerSettings.highLatitudeRule];
  params.polarCircleResolution = prayerSettings.polarCircleResolution;
  return params;
}

function computePrayerSchedule(latitude, longitude, dayStartMs, prayerSettings) {
  const coords = new Coordinates(latitude, longitude);
  const params = buildPrayerParams(coords, prayerSettings);
  const day = new Date(dayStartMs);
  const timesFor = (offsetDays) =>
    new PrayerTimes(
      coords,
      new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate() + offsetDays,
        12,
      ),
      params,
    );

  const today = timesFor(0);
  const sunnahTimes = new SunnahTimes(today);
  return {
    today,
    entries: PRAYER_ORDER.map(({ key, prayer, icon }) => ({
      key,
      prayer,
      icon,
      label: prayerLabelKey(prayer),
      time: today.timeForPrayer(prayer),
    })),
    previousIsha: timesFor(-1).isha,
    nextFajr: timesFor(1).fajr,
    sunnahTimes,
  };
}

function derivePrayerPhase(schedule, nowMs) {
  const timed = schedule.entries.filter((e) => isValidDate(e.time));
  const now = new Date(nowMs);
  const currentPrayer = schedule.today.currentPrayer(now);
  const nextPrayer = schedule.today.nextPrayer(now);
  const current = timed.find((entry) => entry.prayer === currentPrayer) ?? null;
  let next = timed.find((entry) => entry.prayer === nextPrayer) ?? null;
  let nextTime = next ? next.time : null;
  let nextIsTomorrow = false;

  if (nextPrayer === Prayer.None && isValidDate(schedule.nextFajr)) {
    next = schedule.entries.find((e) => e.key === "fajr") ?? null;
    nextTime = schedule.nextFajr;
    nextIsTomorrow = true;
  }

  const startTime = current
    ? current.time
    : isValidDate(schedule.previousIsha) && nowMs < schedule.entries[0].time
      ? schedule.previousIsha
      : null;

  return {
    current: current?.prayer ?? null,
    currentLabel: current?.label ?? null,
    next: next?.prayer ?? null,
    nextLabel: next?.label ?? null,
    nextTimeMs: nextTime ? nextTime.getTime() : null,
    nextTime,
    nextIsTomorrow,
    startMs: startTime ? startTime.getTime() : null,
  };
}

function computeSkyEvents(latitude, longitude, dayStartMs) {
  try {
    const observer = new Observer(latitude, longitude, 0);
    const start = new Date(dayStartMs);
    const dayEndMs = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 1,
    ).getTime();
    const startTime = MakeTime(start);

    const find = (body, direction) => {
      const date = SearchRiseSet(
        body,
        observer,
        direction,
        startTime,
        1.5,
      )?.date;
      const ms = date?.getTime?.();
      return ms != null && ms >= dayStartMs && ms < dayEndMs ? date : null;
    };

    return {
      sunrise: find(Body.Sun, +1),
      sunset: find(Body.Sun, -1),
      moonrise: find(Body.Moon, +1),
      moonset: find(Body.Moon, -1),
    };
  } catch (error) {
    warn("Failed to calculate daily rise and set times:", error);
    return EMPTY_SKY_EVENTS;
  }
}

function computeMoonState(latitude, nowMs) {
  try {
    const time = MakeTime(new Date(nowMs));
    const illum = Illumination(Body.Moon, time);
    const fraction = illum.phase_fraction ?? illum.phaseFraction ?? 0;
    const phaseDeg = MoonPhase(time);
    return {
      moonFraction: fraction,
      moonLabel: moonPhaseLabel(phaseDeg),
      moonWaxing: phaseDeg < 180,
      southern: latitude < 0,
    };
  } catch (error) {
    warn("Failed to calculate lunar phase:", error);
    return EMPTY_MOON;
  }
}

function computeCelestialPositions(latitude, longitude, elevation, nowMs) {
  try {
    const observer = new Observer(latitude, longitude, elevation);
    const date = new Date(nowMs);
    const positionOf = (body) => {
      const equatorial = Equator(body, date, observer, true, true);
      return Horizon(date, observer, equatorial.ra, equatorial.dec, "normal");
    };
    const sun = positionOf(Body.Sun);
    const moon = positionOf(Body.Moon);
    return {
      sun: { altitude: sun.altitude, azimuth: normalizeDegrees(sun.azimuth) },
      moon: { altitude: moon.altitude, azimuth: normalizeDegrees(moon.azimuth) },
    };
  } catch (error) {
    warn("Failed to calculate current celestial positions:", error);
    return null;
  }
}

/* ───────────────────────── heading pipeline (JS) ───────────────────── */

function createHeadingFilter() {
  let value = null;
  let lastRaw = null;
  let lastAt = 0;
  let rate = 0;

  const alpha = (cutoffHz, dtSec) => {
    const tau = 1 / (2 * Math.PI * cutoffHz);
    return 1 / (1 + tau / dtSec);
  };

  return {
    reset() {
      value = null;
      lastRaw = null;
      lastAt = 0;
      rate = 0;
    },
    update(raw, nowMs, lowAccuracy) {
      if (value == null) {
        value = raw;
        lastRaw = raw;
        lastAt = nowMs;
        rate = 0;
        return value;
      }
      const dt = clamp((nowMs - lastAt) / 1000, 0.005, 0.5);
      const instantRate = shortestSignedDelta(lastRaw, raw) / dt;
      lastRaw = raw;
      lastAt = nowMs;
      rate += alpha(FILTER.derivativeCutoff, dt) * (instantRate - rate);
      const cutoff =
        (lowAccuracy ? FILTER.minCutoffLowAccuracy : FILTER.minCutoff) +
        FILTER.beta * Math.abs(rate);
      value = normalizeDegrees(
        value + alpha(cutoff, dt) * shortestSignedDelta(value, raw),
      );
      return value;
    },
  };
}

const INITIAL_COMPASS_STATE = { heading: null, aligned: false };

function createCompassStore() {
  let state = INITIAL_COMPASS_STATE;
  const listeners = new Set();
  return {
    getState: () => state,
    setState(patch) {
      let changed = false;
      for (const key of Object.keys(patch)) {
        if (state[key] !== patch[key]) {
          changed = true;
          break;
        }
      }
      if (!changed) return;
      state = { ...state, ...patch };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const selectHeading = (s) => s.heading;
const selectAligned = (s) => s.aligned;

function useCompassValue(store, selector) {
  const getSnapshot = useCallback(
    () => selector(store.getState()),
    [selector, store],
  );
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}

const fireSuccessHaptic = () => {
  if (Platform.OS === "web") return;
  try {
    Promise.resolve(
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ).catch(() => {});
  } catch {}
};

function createHeadingPipeline({
  store,
  headingSV,
  targetSV,
  snapSV,
  onAccuracy,
  onMode,
  onReading,
}) {
  const filter = createHeadingFilter();

  let running = false;
  let startedAt = 0;
  let qibla = null;
  let accuracy = null;
  let mode = null;
  let gotReading = false;
  let lastHeading = null;
  let lastReadingAt = 0;

  let shown = null;
  let shownAt = 0;
  let pendingShown = null;
  let shownTimer = null;

  let hapticBaselineSet = false;
  let hapticLatched = false;
  let hapticTimer = null;

  const clearShownTimer = () => {
    if (shownTimer) clearTimeout(shownTimer);
    shownTimer = null;
    pendingShown = null;
  };
  const clearHapticTimer = () => {
    if (hapticTimer) clearTimeout(hapticTimer);
    hapticTimer = null;
  };

  const resolveHeading = (reading, now) => {
    const trueHeading = reading?.trueHeading;
    const magHeading = reading?.magHeading;
    if (Number.isFinite(trueHeading) && trueHeading >= 0) {
      return { value: trueHeading, mode: "true" };
    }
    if (
      Number.isFinite(magHeading) &&
      magHeading >= 0 &&
      now - startedAt >= TRUE_HEADING_GRACE_MS
    ) {
      return { value: magHeading, mode: "magnetic" };
    }
    return null;
  };

  const commitShown = (rounded, now) => {
    shown = rounded;
    shownAt = now;
    pendingShown = null;
    store.setState({ heading: rounded });
  };

  const showHeading = (deg, now) => {
    if (
      shown != null &&
      Math.abs(shortestSignedDelta(shown, deg)) < DISPLAY_HYSTERESIS_DEG
    ) {
      pendingShown = null;
      return;
    }
    const rounded = Math.round(deg) % 360;
    if (rounded === shown) {
      pendingShown = null;
      return;
    }
    const elapsed = now - shownAt;
    if (shown == null || elapsed >= HEADING_UI_INTERVAL_MS) {
      commitShown(rounded, now);
      return;
    }
    pendingShown = rounded;
    if (!shownTimer) {
      shownTimer = setTimeout(() => {
        shownTimer = null;
        if (running && pendingShown != null && pendingShown !== shown) {
          commitShown(pendingShown, Date.now());
        }
      }, HEADING_UI_INTERVAL_MS - elapsed);
    }
  };

  const evaluateHaptics = (delta) => {
    if (!hapticBaselineSet) {
      hapticBaselineSet = true;
      hapticLatched = delta <= HAPTIC_ENTER_DEG;
      return;
    }
    if (delta > HAPTIC_EXIT_DEG) {
      hapticLatched = false;
      clearHapticTimer();
      return;
    }
    if (accuracy == null || accuracy < HAPTIC_MIN_ACCURACY) {
      if (hapticTimer) {
        clearHapticTimer();
        hapticLatched = false;
      }
      return;
    }
    if (delta > HAPTIC_ENTER_DEG || hapticLatched || Platform.OS === "web") {
      return;
    }

    hapticLatched = true;
    hapticTimer = setTimeout(() => {
      hapticTimer = null;
      const stillAligned =
        running &&
        qibla != null &&
        lastHeading != null &&
        accuracy != null &&
        accuracy >= HAPTIC_MIN_ACCURACY &&
        Date.now() - lastReadingAt <= 1000 &&
        Math.abs(shortestSignedDelta(lastHeading, qibla)) <= HAPTIC_ENTER_DEG;
      if (stillAligned) fireSuccessHaptic();
      else hapticLatched = false;
    }, HAPTIC_DWELL_MS);
  };

  const evaluate = (headingDeg) => {
    if (qibla == null) return;
    const delta = Math.abs(shortestSignedDelta(headingDeg, qibla));
    const wasAligned = store.getState().aligned;
    store.setState({
      aligned: wasAligned ? delta <= ALIGN_EXIT_DEG : delta <= ALIGN_ENTER_DEG,
    });
    evaluateHaptics(delta);
  };

  return {
    start() {
      running = true;
      startedAt = Date.now();
      filter.reset();
      gotReading = false;
      lastHeading = null;
      lastReadingAt = 0;
      hapticBaselineSet = false;
      hapticLatched = false;
      clearHapticTimer();
      clearShownTimer();
      shown = null;
      shownAt = 0;
      targetSV.set(0);
      snapSV.set(1);
      store.setState({ heading: null, aligned: false });
    },
    stop() {
      running = false;
      clearHapticTimer();
      clearShownTimer();
    },
    hasRecentReading: () =>
      gotReading && Date.now() - lastReadingAt <= NO_HEADING_TIMEOUT_MS,
    markStale() {
      if (!gotReading || Date.now() - lastReadingAt <= NO_HEADING_TIMEOUT_MS) {
        return;
      }
      gotReading = false;
      lastHeading = null;
      shown = null;
      shownAt = 0;
      hapticBaselineSet = false;
      hapticLatched = false;
      clearHapticTimer();
      clearShownTimer();
      targetSV.set(0);
      snapSV.set(1);
      store.setState({ heading: null, aligned: false });
    },
    setQibla(value) {
      qibla = value;
      if (running && lastHeading != null) evaluate(lastHeading);
    },
    push(reading) {
      if (!running) return;
      const now = Date.now();
      const resolved = resolveHeading(reading, now);
      if (!resolved) return;
      const resumed = !gotReading || now - lastReadingAt > NO_HEADING_TIMEOUT_MS;
      if (resumed) filter.reset();

      const nextAccuracy = Number.isFinite(reading.accuracy)
        ? reading.accuracy
        : null;
      if (nextAccuracy !== accuracy) {
        accuracy = nextAccuracy;
        onAccuracy(nextAccuracy);
      }
      if (resolved.mode !== mode) {
        mode = resolved.mode;
        onMode(mode);
      }

      const filtered = filter.update(
        normalizeDegrees(resolved.value),
        now,
        accuracy != null && accuracy < 2,
      );
      lastHeading = filtered;
      lastReadingAt = now;

      targetSV.set(filtered);
      if (resumed) {
        snapSV.set(1);
        gotReading = true;
        onReading();
      }

      showHeading(filtered, now);
      evaluate(filtered);
    },
  };
}

/* ───────────────────────────── screen-level hooks ──────────────────────── */

const ActiveContext = createContext(true);

function useScreenActive() {
  const [focused, setFocused] = useState(true);
  const [appActive, setAppActive] = useState(
    AppState.currentState !== "background",
  );

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      setAppActive(state !== "background");
    });
    return () => sub.remove();
  }, []);

  return focused && appActive;
}

function useClock(intervalMs) {
  const active = useContext(ActiveContext);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  return now;
}

const readTimeStamp = () => {
  const now = new Date();
  return {
    dayStartMs: new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime(),
    moonBucket: Math.floor(now.getTime() / MOON_BUCKET_MS),
  };
};

function useTimeStamp(active) {
  const [stamp, setStamp] = useState(readTimeStamp);
  useEffect(() => {
    if (!active) return undefined;
    const refresh = () =>
      setStamp((prev) => {
        const next = readTimeStamp();
        return next.dayStartMs === prev.dayStartMs &&
          next.moonBucket === prev.moonBucket
          ? prev
          : next;
      });
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [active]);
  return stamp;
}

function usePrayerPhase(schedule, active) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const phase = useMemo(
    () => (schedule ? derivePrayerPhase(schedule, nowMs) : null),
    [schedule, nowMs],
  );
  const boundary = phase?.nextTimeMs ?? null;

  useEffect(() => {
    if (!active || boundary == null) return undefined;
    const wait = clamp(boundary - Date.now() + 300, 500, 2 ** 31 - 1);
    const id = setTimeout(() => setNowMs(Date.now()), wait);
    return () => clearTimeout(id);
  }, [active, boundary]);

  return phase;
}

function useHeadingSmoothing({ headingSV, targetSV, snapSV, active }) {
  const frame = useFrameCallback((info) => {
    "worklet";
    if (snapSV.get() === 1) {
      snapSV.set(0);
      headingSV.set(targetSV.get());
      return;
    }
    const dt = Math.min(
      64,
      info.timeSincePreviousFrame == null ? 16 : info.timeSincePreviousFrame,
    );
    const current = headingSV.get();
    const next = stepVisualHeading(current, targetSV.get(), dt);
    if (next !== current) headingSV.set(next);
  }, false);

  useEffect(() => {
    frame.setActive(active);
    return () => frame.setActive(false);
  }, [frame, active]);
}

function useCityName(location) {
  const [cityName, setCityName] = useState(null);
  const resolvedKeyRef = useRef(null);
  const lat = location ? Math.round(location.latitude * 100) / 100 : null;
  const lon = location ? Math.round(location.longitude * 100) / 100 : null;

  useEffect(() => {
    if (lat == null || lon == null) return undefined;
    const key = `${lat},${lon}`;
    if (key === resolvedKeyRef.current) return undefined;

    let cancelled = false;
    Location.reverseGeocodeAsync({ latitude: lat, longitude: lon })
      .then((places) => {
        if (cancelled) return;
        resolvedKeyRef.current = key;
        setCityName(getCityName(places?.[0]));
      })
      .catch(() => {
        if (!cancelled) setCityName(null);
      });
    return () => {
      cancelled = true;
    };
  }, [lat, lon]);

  return cityName;
}

function useQiblaSensors({ store, headingSV, targetSV, snapSV, qiblaSV }) {
  const [location, setLocation] = useState(null);
  const [locationStatus, setLocationStatus] = useState("loading");
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [hasHeading, setHasHeading] = useState(false);
  const [headingAccuracy, setHeadingAccuracy] = useState(null);
  const [headingMode, setHeadingMode] = useState("true");
  const [headingUnavailable, setHeadingUnavailable] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const locationRef = useRef(null);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const pipelineRef = useRef(null);
  if (pipelineRef.current === null) {
    pipelineRef.current = createHeadingPipeline({
      store,
      headingSV,
      targetSV,
      snapSV,
      onAccuracy: setHeadingAccuracy,
      onMode: setHeadingMode,
      onReading: () => {
        setHasHeading(true);
        setHeadingUnavailable(false);
      },
    });
  }

  const qiblaBearing = useMemo(
    () =>
      location
        ? Math.round(
            getQiblaBearing(location.latitude, location.longitude) * 100,
          ) / 100
        : null,
    [location],
  );

  useLayoutEffect(() => {
    if (qiblaBearing != null) qiblaSV.set(qiblaBearing);
    pipelineRef.current.setQibla(qiblaBearing);
  }, [qiblaBearing, qiblaSV]);

  useFocusEffect(
    useCallback(() => {
      const pipeline = pipelineRef.current;
      let cancelled = false;
      let headingSub = null;
      let noHeadingTimer = null;
      let backgroundedAt = null;

      pipeline.start();
      setHasHeading(false);
      setHeadingUnavailable(false);
      setLocationStatus(locationRef.current ? "refreshing" : "loading");

      const applyLocation = (coords) => {
        const next = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          altitude: Number.isFinite(coords.altitude) ? coords.altitude : 0,
        };
        setLocation((prev) =>
          prev &&
          prev.latitude === next.latitude &&
          prev.longitude === next.longitude &&
          prev.accuracy === next.accuracy &&
          prev.altitude === next.altitude
            ? prev
            : next,
        );
      };

      const startHeading = async () => {
        if (Platform.OS === "web") {
          setHeadingUnavailable(true);
          return;
        }
        try {
          const sub = await Location.watchHeadingAsync((reading) => {
            if (!cancelled) pipeline.push(reading);
          });
          if (cancelled) {
            sub.remove();
            return;
          }
          headingSub = sub;
          const checkHeadingFreshness = () => {
            if (cancelled) return;
            if (!pipeline.hasRecentReading()) {
              pipeline.markStale();
              setHasHeading(false);
              setHeadingUnavailable(true);
            }
            noHeadingTimer = setTimeout(
              checkHeadingFreshness,
              HEADING_FRESHNESS_CHECK_MS,
            );
          };
          noHeadingTimer = setTimeout(
            checkHeadingFreshness,
            NO_HEADING_TIMEOUT_MS,
          );
        } catch (error) {
          warn("Failed to start heading updates:", error);
          if (!cancelled) setHeadingUnavailable(true);
        }
      };

      const fetchPosition = async () => {
        try {
          return await withTimeout(
            Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            }),
            LOCATION_TIMEOUT_MS,
            "Location request timed out",
          );
        } catch (error) {
          const fallback = await Location.getLastKnownPositionAsync({
            maxAge: FALLBACK_LOCATION_MAX_AGE_MS,
          }).catch(() => null);
          if (fallback && isValidLocation(fallback.coords)) return fallback;
          throw error;
        }
      };

      const run = async () => {
        let hasUsableLocation = locationRef.current != null;
        try {
          const permission = await Location.requestForegroundPermissionsAsync();
          if (cancelled) return;
          setCanAskAgain(permission.canAskAgain);

          if (!permission.granted) {
            setLocation(null);
            setLocationStatus("permission");
            return;
          }

          startHeading();

          if (!hasUsableLocation) {
            let cached = null;
            try {
              cached = await Location.getLastKnownPositionAsync({
                maxAge: CACHED_LOCATION_MAX_AGE_MS,
                requiredAccuracy: 1000,
              });
            } catch (error) {
              warn("Failed to read cached Qibla location:", error);
            }
            if (cancelled) return;
            if (cached && isValidLocation(cached.coords)) {
              hasUsableLocation = true;
              applyLocation(cached.coords);
              setLocationStatus("refreshing");
            }
          }

          const servicesEnabled = await Location.hasServicesEnabledAsync();
          if (cancelled) return;
          if (!servicesEnabled) {
            setLocationStatus(hasUsableLocation ? "ready" : "error");
            return;
          }

          const position = await fetchPosition();
          if (cancelled) return;
          if (!isValidLocation(position.coords)) {
            throw new Error("Invalid location coordinates");
          }
          hasUsableLocation = true;
          applyLocation(position.coords);
          setLocationStatus("ready");
        } catch (error) {
          warn("Failed to update Qibla location:", error);
          if (!cancelled) {
            setLocationStatus(hasUsableLocation ? "ready" : "error");
          }
        }
      };

      run();

      const appStateSub = AppState.addEventListener("change", (state) => {
        if (state === "background") {
          backgroundedAt = Date.now();
        } else if (state === "active" && backgroundedAt != null) {
          const away = Date.now() - backgroundedAt;
          backgroundedAt = null;
          if (away >= RESUME_REFRESH_AFTER_MS) setRetryToken((v) => v + 1);
        }
      });

      return () => {
        cancelled = true;
        appStateSub.remove();
        headingSub?.remove();
        if (noHeadingTimer) clearTimeout(noHeadingTimer);
        pipeline.stop();
      };
    // retryToken intentionally recreates this focus effect to recover sensors.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [retryToken]),
  );

  const retry = useCallback(() => setRetryToken((v) => v + 1), []);

  return {
    location,
    qiblaBearing,
    locationStatus,
    canAskAgain,
    hasHeading,
    headingAccuracy,
    headingMode,
    headingUnavailable,
    retry,
  };
}

/* ───────────────────────────── compass ─────────────────────────────── */

const CompassRing = memo(({ size, headingSV, qiblaAngle, dial }) => {
  const spin = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-headingSV.get()}deg` }],
  }));

  const c = size / 2;
  const outerR = c - 6;
  const tickOuter = c - 16;
  const innerMajor = c - 36;
  const innerMid = c - 28;
  const innerMinor = c - 24;
  const hairlineR = c - 42;
  const labelR = c - 52;
  const markerR = c - 76;

  const tickPaths = useMemo(() => {
    const paths = { major: [], mid: [], minor: [] };
    TICKS.forEach((i) => {
      const angle = (i * 5 * Math.PI) / 180;
      const major = i % 6 === 0;
      const mid = i % 3 === 0;
      const inner = major ? innerMajor : mid ? innerMid : innerMinor;
      const x1 = c + Math.sin(angle) * inner;
      const y1 = c - Math.cos(angle) * inner;
      const x2 = c + Math.sin(angle) * tickOuter;
      const y2 = c - Math.cos(angle) * tickOuter;
      const key = major ? "major" : mid ? "mid" : "minor";
      paths[key].push(
        `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`,
      );
    });
    return {
      major: paths.major.join(""),
      mid: paths.mid.join(""),
      minor: paths.minor.join(""),
    };
  }, [c, tickOuter, innerMajor, innerMid, innerMinor]);

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.centerContent,
        styles.passive,
        spin,
      ]}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={c}
          cy={c}
          r={outerR}
          stroke={dial.rim}
          strokeWidth={1.5}
          fill="none"
        />
        <Circle
          cx={c}
          cy={c}
          r={hairlineR}
          stroke={dial.rim}
          strokeWidth={1}
          opacity={0.65}
          fill="none"
        />
        <Path
          d={tickPaths.minor}
          stroke={dial.tick}
          strokeWidth={1}
          strokeLinecap="round"
        />
        <Path
          d={tickPaths.mid}
          stroke={dial.tick}
          strokeWidth={1.4}
          strokeLinecap="round"
        />
        <Path
          d={tickPaths.major}
          stroke={dial.tickMajor}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        {DEGREE_LABELS.map((deg) => (
          <SvgText
            key={deg}
            x={c}
            y={c - labelR + 4}
            transform={`rotate(${deg} ${c} ${c})`}
            fill={dial.label}
            fontSize={10}
            fontWeight="600"
            textAnchor="middle"
            opacity={0.8}
          >
            {deg}
          </SvgText>
        ))}
        {CARDINALS.map(({ deg, label, primary }) => (
          <SvgText
            key={label}
            x={c}
            y={c - labelR + 6}
            transform={`rotate(${deg} ${c} ${c})`}
            fill={primary ? dial.gold : dial.label}
            fontSize={primary ? 18 : 14}
            fontWeight={primary ? "800" : "700"}
            textAnchor="middle"
          >
            {label}
          </SvgText>
        ))}
        {qiblaAngle != null && (
          <G rotation={qiblaAngle} origin={`${c}, ${c}`}>
            <Circle
              cx={c}
              cy={c - markerR}
              r={18}
              fill={dial.gold}
              opacity={0.12}
            />
            <Rect
              x={c - 11}
              y={c - markerR - 11}
              width={22}
              height={22}
              rx={5}
              fill="#0c1211"
              stroke={dial.gold}
              strokeOpacity={0.5}
              strokeWidth={1.2}
            />
            <Rect
              x={c - 11}
              y={c - markerR - 5}
              width={22}
              height={5}
              fill={dial.gold}
            />
          </G>
        )}
      </Svg>
    </Animated.View>
  );
});
CompassRing.displayName = "CompassRing";

const QiblaNeedle = memo(({ size, headingSV, qiblaSV, dial, store }) => {
  const isAligned = useCompassValue(store, selectAligned);
  const spin = useAnimatedStyle(() => ({
    transform: [{ rotate: `${qiblaSV.get() - headingSV.get()}deg` }],
  }));
  const c = size / 2;
  const len = c - 80;
  const tail = len * 0.36;
  const needleColor = isAligned ? dial.aligned : dial.needle;

  return (
    <Animated.View
      entering={FadeIn.duration(280)}
      style={[
        StyleSheet.absoluteFill,
        styles.centerContent,
        styles.passive,
        spin,
      ]}
    >
      <Svg width={size} height={size}>
        <Path
          d={`M ${c} ${c - len} L ${c + 7.5} ${c} L ${c - 7.5} ${c} Z`}
          fill={needleColor}
        />
        <Path
          d={`M ${c} ${c + tail} L ${c + 5.5} ${c} L ${c - 5.5} ${c} Z`}
          fill={dial.tail}
        />
        <Circle
          cx={c}
          cy={c}
          r={11}
          fill={dial.face}
          stroke={dial.rim}
          strokeWidth={1.5}
        />
        <Circle cx={c} cy={c} r={5} fill={dial.gold} />
      </Svg>
    </Animated.View>
  );
});
QiblaNeedle.displayName = "QiblaNeedle";

const AlignmentHalo = memo(({ size, store, dial }) => {
  const active = useContext(ActiveContext);
  const isAligned = useCompassValue(store, selectAligned);
  const pulse = useSharedValue(0);
  const pulsing = isAligned && active;

  useEffect(() => {
    if (pulsing) {
      pulse.set(
        withRepeat(
          withSequence(
            withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }),
            withTiming(0.4, {
              duration: 700,
              easing: Easing.inOut(Easing.quad),
            }),
          ),
          -1,
          false,
        ),
      );
    } else {
      cancelAnimation(pulse);
      pulse.set(withTiming(0, { duration: 200 }));
    }
    return () => cancelAnimation(pulse);
  }, [pulsing, pulse]);

  const glowStyle = useAnimatedStyle(() => ({ opacity: pulse.get() * 0.14 }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <>
      <Animated.View
        style={[
          styles.halo,
          {
            width: size + 44,
            height: size + 44,
            borderRadius: (size + 44) / 2,
            backgroundColor: dial.aligned,
          },
          glowStyle,
        ]}
      />
      <Animated.View
        style={[
          styles.halo,
          styles.haloRing,
          {
            width: size + 14,
            height: size + 14,
            borderRadius: (size + 14) / 2,
            borderColor: dial.aligned,
          },
          ringStyle,
        ]}
      />
    </>
  );
});
AlignmentHalo.displayName = "AlignmentHalo";

const TopPointer = memo(({ color }) => (
  <View style={styles.topPointerWrap}>
    <View style={[styles.topPointer, { borderTopColor: color }]} />
  </View>
));
TopPointer.displayName = "TopPointer";

const CompassDial = memo(
  ({ size, headingSV, qiblaSV, qiblaBearing, hasHeading, dial, store, t }) => (
    <Animated.View
      entering={FadeInDown.delay(40).duration(420)}
      style={[styles.dialStage, { width: size, height: size }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        !hasHeading || qiblaBearing === null
          ? t("Waiting for compass...")
          : `${t("Qibla bearing")} ${Math.round(qiblaBearing)}°`
      }
    >
      <AlignmentHalo size={size} store={store} dial={dial} />
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.bezel,
          {
            borderRadius: size / 2,
            backgroundColor: dial.face,
            borderColor: dial.rim,
          },
        ]}
      />
      <CompassRing
        size={size}
        headingSV={headingSV}
        qiblaAngle={qiblaBearing}
        dial={dial}
      />
      {qiblaBearing != null && hasHeading && (
        <QiblaNeedle
          size={size}
          headingSV={headingSV}
          qiblaSV={qiblaSV}
          dial={dial}
          store={store}
        />
      )}
      <TopPointer color={dial.gold} />
    </Animated.View>
  ),
);
CompassDial.displayName = "CompassDial";

/* ───────────────────────────── UI pieces ───────────────────────────── */

const FloatingHeader = memo(
  ({ topInset, title, subtitle, busy, onBack, onRefresh, colors, t }) => (
    <View style={[styles.floatingHeader, { paddingTop: topInset + 8 }]}>
      <View style={styles.floatingHeaderRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Back")}
          hitSlop={8}
          onPress={onBack}
          style={[
            styles.headerPill,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          <Icon source="arrow-left" size={20} color={colors.onSurface} />
        </Pressable>

        <View
          style={[
            styles.headerTitlePill,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          <Text
            style={[styles.headerTitle, { color: colors.onSurface }]}
            numberOfLines={1}
          >
            {title}
          </Text>
          <Text
            style={[styles.headerCity, { color: colors.onSurfaceVariant }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Refresh location")}
          accessibilityState={{ busy, disabled: busy }}
          disabled={busy}
          hitSlop={8}
          onPress={onRefresh}
          style={[
            styles.headerPill,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={colors.onSurface} />
          ) : (
            <Icon source="refresh" size={20} color={colors.onSurface} />
          )}
        </Pressable>
      </View>
    </View>
  ),
);
FloatingHeader.displayName = "FloatingHeader";

const StatChip = memo(({ icon, label, value, colors }) => (
  <View style={styles.statChip}>
    <View
      style={[
        styles.statIconWrap,
        { backgroundColor: colors.surfaceVariant || "#eef2f1" },
      ]}
    >
      <Icon source={icon} size={15} color={colors.primary} />
    </View>
    <Text style={[styles.statValue, { color: colors.onSurface }]}>{value}</Text>
    <Text style={[styles.statLabel, { color: colors.onSurfaceVariant }]}>
      {label}
    </Text>
  </View>
));
StatChip.displayName = "StatChip";

const PrayerPreferenceMenu = memo(
  ({ label, value, options, disabled, colors, t, onSelect }) => {
    const [visible, setVisible] = useState(false);
    const selected = options.find((option) => option.value === value);

    return (
      <View style={styles.preferenceMenuWrap}>
        <Text style={[styles.preferenceLabel, { color: colors.onSurfaceVariant }]}>
          {t(label)}
        </Text>
        <Menu
          visible={visible}
          onDismiss={() => setVisible(false)}
          anchor={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t(label)}: ${t(selected?.label ?? value)}`}
              accessibilityState={{ disabled, expanded: visible }}
              disabled={disabled}
              onPress={() => setVisible(true)}
              style={[
                styles.preferenceButton,
                {
                  backgroundColor: colors.surfaceVariant || colors.background,
                  borderColor: colors.outlineVariant,
                  opacity: disabled ? 0.55 : 1,
                },
              ]}
            >
              <Text
                style={[styles.preferenceValue, { color: colors.onSurface }]}
                numberOfLines={1}
              >
                {t(selected?.label ?? value)}
              </Text>
              <Icon
                source="chevron-down"
                size={18}
                color={colors.onSurfaceVariant}
              />
            </Pressable>
          }
          contentStyle={[
            styles.preferenceMenu,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
            },
          ]}
        >
          {options.map((option) => (
            <Menu.Item
              key={option.value}
              title={t(option.label)}
              leadingIcon={option.value === value ? "check" : undefined}
              titleStyle={{ color: colors.onSurface }}
              onPress={() => {
                setVisible(false);
                onSelect(option.value);
              }}
            />
          ))}
        </Menu>
      </View>
    );
  },
);
PrayerPreferenceMenu.displayName = "PrayerPreferenceMenu";

const PrayerSettingsCard = memo(
  ({ settings, onChange, ready, colors, t }) => (
    <View
      style={[
        styles.prayerSettingsCard,
        { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
      ]}
    >
      <View style={styles.prayerSettingsHeader}>
        <View
          style={[
            styles.prayerSettingsIcon,
            { backgroundColor: colors.surfaceVariant || "#eef2f1" },
          ]}
        >
          <Icon source="tune-variant" size={18} color={colors.primary} />
        </View>
        <View style={styles.prayerSettingsHeading}>
          <Text style={[styles.prayerSettingsTitle, { color: colors.onSurface }]}>
            {t("Prayer calculations")}
          </Text>
          <Text
            style={[
              styles.prayerSettingsDescription,
              { color: colors.onSurfaceVariant },
            ]}
          >
            {t("Prayer times update to match your selected method.")}
          </Text>
        </View>
      </View>

      <PrayerPreferenceMenu
        label="Calculation method"
        value={settings.calculationMethod}
        options={CALCULATION_METHODS}
        disabled={!ready}
        colors={colors}
        t={t}
        onSelect={(value) => onChange("calculationMethod", value)}
      />

      <View style={styles.preferenceMenuWrap}>
        <Text style={[styles.preferenceLabel, { color: colors.onSurfaceVariant }]}>
          {t("Asr juristic method")}
        </Text>
        <View style={styles.preferenceSegments}>
          {MADHAB_OPTIONS.map((option) => {
            const selected = settings.madhab === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: !ready }}
                disabled={!ready}
                onPress={() => onChange("madhab", option.value)}
                style={[
                  styles.preferenceSegment,
                  {
                    backgroundColor: selected
                      ? colors.primary
                      : colors.surfaceVariant || colors.background,
                    borderColor: selected
                      ? colors.primary
                      : colors.outlineVariant,
                    opacity: ready ? 1 : 0.55,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.preferenceSegmentText,
                    {
                      color: selected
                        ? colors.onPrimary || "#ffffff"
                        : colors.onSurface,
                    },
                  ]}
                >
                  {t(option.label)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <PrayerPreferenceMenu
        label="High-latitude adjustment"
        value={settings.highLatitudeRule}
        options={HIGH_LATITUDE_RULES}
        disabled={!ready}
        colors={colors}
        t={t}
        onSelect={(value) => onChange("highLatitudeRule", value)}
      />

      <PrayerPreferenceMenu
        label="Polar-circle adjustment"
        value={settings.polarCircleResolution}
        options={POLAR_CIRCLE_RULES}
        disabled={!ready}
        colors={colors}
        t={t}
        onSelect={(value) => onChange("polarCircleResolution", value)}
      />
    </View>
  ),
);
PrayerSettingsCard.displayName = "PrayerSettingsCard";

const HeadingReadout = memo(({ store, qiblaBearing, dial, colors, t }) => {
  const heading = useCompassValue(store, selectHeading);
  const isAligned = useCompassValue(store, selectAligned);
  const headingColor = isAligned ? dial.aligned : colors.onSurface;

  return (
    <View style={styles.readout}>
      <View style={styles.readoutRow}>
        <Text style={[styles.readoutValue, { color: headingColor }]}>
          {heading === null ? "–––" : heading}
          <Text style={[styles.readoutUnit, { color: headingColor }]}>°</Text>
        </Text>
        <View
          style={[
            styles.cardinalBadge,
            {
              backgroundColor: isAligned
                ? `${dial.aligned}18`
                : colors.surfaceVariant || "#eef2f1",
            },
          ]}
        >
          <Text
            style={[
              styles.cardinalText,
              { color: isAligned ? dial.aligned : colors.onSurface },
            ]}
          >
            {heading === null ? "—" : cardinalOf(heading)}
          </Text>
        </View>
      </View>
      <Text style={[styles.readoutCaption, { color: colors.onSurfaceVariant }]}>
        {qiblaBearing === null
          ? t("Waiting for location...")
          : t("Qibla bearing from true north", {
              bearing: Math.round(qiblaBearing),
            })}
      </Text>
    </View>
  );
});
HeadingReadout.displayName = "HeadingReadout";

const GuidancePill = memo(({ store, qiblaBearing, dial, colors, t }) => {
  const heading = useCompassValue(store, selectHeading);
  const isAligned = useCompassValue(store, selectAligned);

  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    if (isAligned) {
      AccessibilityInfo.announceForAccessibility(
        tRef.current("You are facing the Qibla"),
      );
    }
  }, [isAligned]);

  if (qiblaBearing == null || heading == null) return null;

  const delta = shortestSignedDelta(heading, qiblaBearing);
  const icon = isAligned
    ? "check-decagram-outline"
    : delta > 0
      ? "rotate-right"
      : "rotate-left";
  const text = isAligned
    ? t("You are facing the Qibla")
    : `${delta > 0 ? t("Turn right") : t("Turn left")} · ${Math.round(Math.abs(delta))}°`;

  return (
    <View
      style={[
        styles.guidance,
        {
          backgroundColor: isAligned ? `${dial.aligned}14` : colors.surface,
          borderColor: isAligned ? dial.aligned : colors.outlineVariant,
        },
      ]}
    >
      <Icon
        source={icon}
        size={18}
        color={isAligned ? dial.aligned : colors.onSurfaceVariant}
      />
      <Text
        style={[
          styles.guidanceText,
          { color: isAligned ? dial.aligned : colors.onSurface },
        ]}
      >
        {text}
      </Text>
    </View>
  );
});
GuidancePill.displayName = "GuidancePill";

const StatusCard = memo(({ status, colors, actionLabel, onAction }) => {
  const toneColor =
    status.tone === "error"
      ? colors.error || "#dc2626"
      : status.tone === "warn"
        ? "#b45309"
        : status.tone === "muted"
          ? colors.onSurfaceVariant
          : colors.primary;

  return (
    <Animated.View
      entering={FadeInDown.duration(300)}
      style={[
        styles.statusCard,
        {
          backgroundColor: colors.surface,
          borderColor: colors.outlineVariant,
        },
      ]}
    >
      <View style={styles.statusRow}>
        <View
          style={[styles.statusIconWrap, { backgroundColor: `${toneColor}18` }]}
        >
          <Icon source={status.icon} size={20} color={toneColor} />
        </View>
        <View style={styles.statusTexts}>
          <Text style={[styles.statusTitle, { color: colors.onSurface }]}>
            {status.title}
          </Text>
          {status.description ? (
            <Text
              style={[
                styles.statusDescription,
                { color: colors.onSurfaceVariant },
              ]}
            >
              {status.description}
            </Text>
          ) : null}
        </View>
        {status.busy && (
          <ActivityIndicator color={colors.primary} size="small" />
        )}
      </View>
      {status.action && (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => [
            styles.actionButton,
            { backgroundColor: colors.primary, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Icon
            source={Platform.OS === "ios" ? "chevron-right" : "arrow-right"}
            size={18}
            color="#ffffff"
          />
        </Pressable>
      )}
    </Animated.View>
  );
});
StatusCard.displayName = "StatusCard";

const CountdownRing = memo(
  ({ progress, size, stroke, track, color, children }) => {
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - clamp(progress, 0, 1));

    return (
      <View style={[styles.ringBox, { width: size, height: size }]}>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={track}
            strokeWidth={stroke}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
            rotation={-90}
            origin={`${size / 2}, ${size / 2}`}
          />
        </Svg>
        {children}
      </View>
    );
  },
);
CountdownRing.displayName = "CountdownRing";

const NextPrayerCard = memo(({ phase, colors, dial, t }) => {
  const nowMs = useClock(1000);
  if (!phase?.nextLabel || phase.nextTimeMs == null) return null;

  const remain = Math.max(0, phase.nextTimeMs - nowMs);
  const span = phase.startMs != null ? phase.nextTimeMs - phase.startMs : 0;
  const progress = span > 0 ? clamp((nowMs - phase.startMs) / span, 0, 1) : 0;
  const clock = formatClock(phase.nextTime, t);

  return (
    <View
      style={[
        styles.nextCard,
        { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
      ]}
    >
      <View style={styles.nextLeft}>
        <Text style={[styles.nextEyebrow, { color: colors.primary }]}>
          {phase.currentLabel
            ? `${t("Now")}: ${t(phase.currentLabel)}`
            : t("Next prayer")}
        </Text>
        <Text style={[styles.nextName, { color: colors.onSurface }]}>
          {t(phase.nextLabel)}
        </Text>
        <Text style={[styles.nextClock, { color: colors.onSurfaceVariant }]}>
          {phase.nextIsTomorrow ? `${t("Tomorrow")} · ${clock}` : clock}
        </Text>
      </View>
      <CountdownRing
        progress={progress}
        size={78}
        stroke={5}
        track={colors.surfaceVariant || "#e8eeec"}
        color={dial.aligned}
      >
        <Text style={[styles.countdownText, { color: dial.aligned }]}>
          {formatCountdown(remain)}
        </Text>
      </CountdownRing>
    </View>
  );
});
NextPrayerCard.displayName = "NextPrayerCard";

const PrayerStrip = memo(({ schedule, phase, colors, dial, t }) => {
  if (!schedule?.entries?.length) return null;
  return (
    <View
      style={[
        styles.prayerStrip,
        { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
      ]}
    >
      <Text style={[styles.sectionTitle, { color: colors.onSurface }]}>
        {t("Today")}
      </Text>
      <View style={styles.prayerGrid}>
        {schedule.entries.map((p) => {
          const isNext =
            !!phase && !phase.nextIsTomorrow && p.prayer === phase.next;
          const isCurrent = !!phase && p.prayer === phase.current;
          const accent = isNext
            ? dial.aligned
            : isCurrent
              ? colors.primary
              : colors.onSurfaceVariant;
          return (
            <View
              key={p.key}
              style={[
                styles.prayerCell,
                isNext && {
                  backgroundColor: `${dial.aligned}12`,
                  borderColor: dial.aligned,
                },
                isCurrent &&
                  !isNext && {
                    backgroundColor: colors.surfaceVariant || "#eef2f1",
                    borderColor: colors.outlineVariant,
                  },
              ]}
            >
              <Icon source={p.icon} size={15} color={accent} />
              <Text style={[styles.prayerName, { color: accent }]}>
                {t(p.label)}
              </Text>
              <Text
                style={[
                  styles.prayerTime,
                  { color: isNext ? dial.aligned : colors.onSurface },
                ]}
              >
                {formatClock(p.time, t)}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.sunnahTimes}>
        <View style={styles.sunnahTime}>
          <Icon
            source="moon-first-quarter"
            size={16}
            color={colors.primary}
          />
          <View style={styles.sunnahTimeText}>
            <Text style={[styles.sunnahLabel, { color: colors.onSurfaceVariant }]}>
              {t("Middle of the night")}
            </Text>
            <Text style={[styles.sunnahValue, { color: colors.onSurface }]}>
              {formatClock(schedule.sunnahTimes.middleOfTheNight, t)}
            </Text>
          </View>
        </View>
        <View style={styles.sunnahDivider} />
        <View style={styles.sunnahTime}>
          <Icon
            source="moon-waning-crescent"
            size={16}
            color={colors.primary}
          />
          <View style={styles.sunnahTimeText}>
            <Text style={[styles.sunnahLabel, { color: colors.onSurfaceVariant }]}>
              {t("Last third of the night")}
            </Text>
            <Text style={[styles.sunnahValue, { color: colors.onSurface }]}>
              {formatClock(schedule.sunnahTimes.lastThirdOfTheNight, t)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
});
PrayerStrip.displayName = "PrayerStrip";

const MoonGlyph = memo(({ fraction, waxing, southern, size, color, track }) => {
  const f = clamp(fraction ?? 0, 0, 1);
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 1;

  let lit = null;
  if (f > 0.985) {
    lit = <Circle cx={cx} cy={cy} r={R} fill={color} opacity={0.9} />;
  } else if (f > 0.015) {
    const litRight = waxing !== southern;
    const outerSweep = litRight ? 1 : 0;
    const innerSweep = f < 0.5 === litRight ? 0 : 1;
    const rx = R * Math.abs(1 - 2 * f);
    lit = (
      <Path
        d={`M ${cx} ${cy - R} A ${R} ${R} 0 0 ${outerSweep} ${cx} ${cy + R} A ${rx} ${R} 0 0 ${innerSweep} ${cx} ${cy - R} Z`}
        fill={color}
        opacity={0.9}
      />
    );
  }

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={R} fill={track} />
        {lit}
        <Circle
          cx={cx}
          cy={cy}
          r={R}
          stroke={color}
          strokeWidth={1.5}
          fill="none"
          opacity={0.4}
        />
      </Svg>
    </View>
  );
});
MoonGlyph.displayName = "MoonGlyph";

const SunPathCard = memo(({ sky, colors, dial, t }) => {
  const nowMs = useClock(60_000);

  const sunriseMs = sky?.sunrise?.getTime() ?? 0;
  const sunsetMs = sky?.sunset?.getTime() ?? 0;
  const dayLengthMs = sunsetMs - sunriseMs;
  const valid = dayLengthMs > 0;
  const isDay = valid && nowMs >= sunriseMs && nowMs <= sunsetMs;
  const progress = valid ? clamp((nowMs - sunriseMs) / dayLengthMs, 0, 1) : 0;
  const remainingMs = isDay ? sunsetMs - nowMs : 0;

  const animatedProgress = useSharedValue(progress);
  useEffect(() => {
    animatedProgress.set(
      withTiming(progress, { duration: 900, easing: Easing.linear }),
    );
  }, [animatedProgress, progress]);

  const animatedMarkerProps = useAnimatedProps(() => {
    const p = animatedProgress.get();
    return {
      cx: 12 + p * (SUN_CHART_WIDTH - 24),
      cy: SUN_CHART_HEIGHT - 8 - 2 * p * (1 - p) * (SUN_CHART_HEIGHT - 16),
    };
  });

  if (!valid) return null;

  const dayH = Math.floor(dayLengthMs / 3_600_000);
  const dayM = Math.floor((dayLengthMs % 3_600_000) / 60_000);
  const remH = Math.floor(remainingMs / 3_600_000);
  const remM = Math.floor((remainingMs % 3_600_000) / 60_000);

  const W = SUN_CHART_WIDTH;
  const H = SUN_CHART_HEIGHT;
  const arc = `M 12 ${H - 8} Q ${W / 2} 8 ${W - 12} ${H - 8}`;

  return (
    <View
      style={[
        styles.sunCard,
        { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
      ]}
    >
      <View style={styles.sunLabels}>
        <View>
          <Text style={[styles.sunLabel, { color: dial.gold }]}>
            {t("Sunrise")}
          </Text>
          <Text style={[styles.sunTime, { color: colors.onSurfaceVariant }]}>
            {formatClock(sky.sunrise, t)}
          </Text>
        </View>
        <View style={styles.sunEndpointRight}>
          <Text style={[styles.sunLabel, { color: "#dc2626" }]}>
            {t("Sunset")}
          </Text>
          <Text style={[styles.sunTime, { color: colors.onSurfaceVariant }]}>
            {formatClock(sky.sunset, t)}
          </Text>
        </View>
      </View>

      <View style={styles.sunArcWrap}>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <LinearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#93c5fd" stopOpacity="0.35" />
              <Stop offset="100%" stopColor="#93c5fd" stopOpacity="0.02" />
            </LinearGradient>
          </Defs>
          <Path
            d={`${arc} L ${W - 12} ${H} L 12 ${H} Z`}
            fill="url(#skyFill)"
          />
          <Path
            d={arc}
            stroke={colors.outlineVariant}
            strokeWidth={1.5}
            fill="none"
            strokeLinecap="round"
          />
          <AnimatedCircle
            animatedProps={animatedMarkerProps}
            r={14}
            fill={dial.gold}
            opacity={isDay ? 0.18 : 0.06}
          />
          <AnimatedCircle
            animatedProps={animatedMarkerProps}
            r={9}
            fill={dial.gold}
            opacity={isDay ? 1 : 0.35}
          />
        </Svg>
      </View>

      <View style={styles.sunStats}>
        <Text style={[styles.sunStat, { color: colors.onSurfaceVariant }]}>
          {t("Day length")}:{" "}
          <Text style={{ color: colors.onSurface, fontWeight: "700" }}>
            {dayH}h {pad2(dayM)}m
          </Text>
        </Text>
        <Text style={[styles.sunStatCenter, { color: dial.gold }]}>
          {t("Noon")}
        </Text>
        <Text style={[styles.sunStat, { color: colors.onSurfaceVariant }]}>
          {t("Remaining")}:{" "}
          <Text style={{ color: colors.onSurface, fontWeight: "700" }}>
            {remH}h {pad2(remM)}m
          </Text>
        </Text>
      </View>
    </View>
  );
});
SunPathCard.displayName = "SunPathCard";

const SkyCard = memo(({ sky, location, colors, dial, t }) => {
  const nowMs = useClock(60_000);
  const positionTime = Math.floor(nowMs / 60_000) * 60_000;
  const latitude = location?.latitude;
  const longitude = location?.longitude;
  const elevation = location?.altitude ?? 0;
  const positions = useMemo(
    () =>
      Number.isFinite(latitude) && Number.isFinite(longitude)
        ? computeCelestialPositions(latitude, longitude, elevation, positionTime)
        : null,
    [elevation, latitude, longitude, positionTime],
  );

  if (!sky) return null;
  const items = [
    { icon: "weather-sunset-up", label: "Sunrise", time: sky.sunrise },
    { icon: "weather-sunset", label: "Sunset", time: sky.sunset },
    { icon: "moon-waxing-crescent", label: "Moonrise", time: sky.moonrise },
    { icon: "moon-waning-crescent", label: "Moonset", time: sky.moonset },
  ];

  return (
    <View
      style={[
        styles.skyCard,
        { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
      ]}
    >
      <View style={styles.skyMoon}>
        <MoonGlyph
          fraction={sky.moonFraction ?? 0}
          waxing={sky.moonWaxing}
          southern={sky.southern}
          size={52}
          color={dial.gold}
          track={colors.surfaceVariant || "#eef2f1"}
        />
        <View style={styles.skyMoonText}>
          <Text style={[styles.skyTitle, { color: colors.onSurface }]}>
            {t(sky.moonLabel ?? "Moon")}
          </Text>
          <Text style={[styles.skySub, { color: colors.onSurfaceVariant }]}>
            {sky.moonFraction != null
              ? `${Math.round(sky.moonFraction * 100)}% ${t("illuminated")}`
              : "—"}
          </Text>
        </View>
      </View>

      <View style={styles.skyGrid}>
        {items.map((item, index) => (
          <React.Fragment key={item.label}>
            {index > 0 && (
              <View
                style={[
                  styles.skyDivider,
                  { backgroundColor: colors.outlineVariant },
                ]}
              />
            )}
            <View style={styles.skyChip}>
              <Icon source={item.icon} size={15} color={dial.gold} />
              <Text
                style={[
                  styles.skyChipLabel,
                  { color: colors.onSurfaceVariant },
                ]}
              >
                {t(item.label)}
              </Text>
              <Text style={[styles.skyChipValue, { color: colors.onSurface }]}>
                {formatClock(item.time, t)}
              </Text>
            </View>
          </React.Fragment>
        ))}
      </View>

      <View style={styles.skyPositions}>
        {[
          { key: "sun", icon: "white-balance-sunny", label: "Sun position" },
          {
            key: "moon",
            icon: "moon-waning-crescent",
            label: "Moon position",
          },
        ].map((item) => {
          const position = positions?.[item.key];
          return (
            <View
              key={item.key}
              style={[
                styles.skyPosition,
                { backgroundColor: colors.surfaceVariant || "#eef2f1" },
              ]}
            >
              <View style={styles.skyPositionHeading}>
                <Icon source={item.icon} size={15} color={dial.gold} />
                <Text
                  style={[
                    styles.skyPositionLabel,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {t(item.label)}
                </Text>
              </View>
              <Text style={[styles.skyPositionValue, { color: colors.onSurface }]}>
                {position
                  ? `${t("Altitude")} ${Math.round(position.altitude)}° · ${t("Azimuth")} ${Math.round(position.azimuth)}°`
                  : "—"}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
});
SkyCard.displayName = "SkyCard";

/* ───────────────────────────── main screen ─────────────────────────── */

const Qibla = () => {
  const theme = useTheme();
  const navigation = useNavigation();
  const router = useRouter();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const active = useScreenActive();
  const {
    settings: prayerSettings,
    updateSetting: updatePrayerSetting,
    ready: prayerSettingsReady,
  } = usePrayerSettings();

  const colors = theme.colors;
  const dial = useMemo(
    () => (theme.dark ? DIAL_DARK : DIAL_LIGHT),
    [theme.dark],
  );
  const compassSize = Math.max(220, Math.min(width - 56, 300));

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  const [store] = useState(createCompassStore);
  const headingSV = useSharedValue(0);
  const targetSV = useSharedValue(0);
  const snapSV = useSharedValue(0);
  const qiblaSV = useSharedValue(0);
  useHeadingSmoothing({ headingSV, targetSV, snapSV, active });

  const {
    location,
    qiblaBearing,
    locationStatus,
    canAskAgain,
    hasHeading,
    headingAccuracy,
    headingMode,
    headingUnavailable,
    retry,
  } = useQiblaSensors({ store, headingSV, targetSV, snapSV, qiblaSV });

  const cityName = useCityName(location);

  const lat = location ? Math.round(location.latitude * 1000) / 1000 : null;
  const lon = location ? Math.round(location.longitude * 1000) / 1000 : null;
  const stamp = useTimeStamp(active);

  const schedule = useMemo(() => {
    if (lat == null || lon == null) return null;
    try {
      return computePrayerSchedule(
        lat,
        lon,
        stamp.dayStartMs,
        prayerSettings,
      );
    } catch (error) {
      warn("Prayer calculation failed:", error);
      return null;
    }
  }, [lat, lon, prayerSettings, stamp.dayStartMs]);
  const phase = usePrayerPhase(schedule, active);

  const skyEvents = useMemo(
    () =>
      lat == null || lon == null
        ? null
        : computeSkyEvents(lat, lon, stamp.dayStartMs),
    [lat, lon, stamp.dayStartMs],
  );
  const moon = useMemo(
    () =>
      lat == null
        ? null
        : computeMoonState(lat, stamp.moonBucket * MOON_BUCKET_MS),
    [lat, stamp.moonBucket],
  );
  const sky = useMemo(
    () => (skyEvents && moon ? { ...skyEvents, ...moon } : null),
    [skyEvents, moon],
  );
  const hasSunArc = !!(sky?.sunrise && sky?.sunset);

  const accuracyLabel =
    headingAccuracy === 3
      ? t("High")
      : headingAccuracy === 2
        ? t("Moderate")
        : headingAccuracy === 1
          ? t("Low")
          : headingAccuracy === 0
            ? t("Unreliable")
            : null;

  const handleBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  const needsSettings = locationStatus === "permission" && !canAskAgain;
  const busy = locationStatus === "loading" || locationStatus === "refreshing";

  const status = useMemo(() => {
    if (locationStatus === "loading")
      return {
        icon: "map-marker-outline",
        title: t("Locating your position..."),
        busy: true,
        tone: "info",
      };
    if (locationStatus === "permission")
      return {
        icon: "map-marker-off-outline",
        title: t("Location permission is off"),
        description: t(
          "Location permission is needed to calculate the Qibla direction.",
        ),
        tone: "error",
        action: true,
      };
    if (locationStatus === "error")
      return {
        icon: "alert-circle-outline",
        title: t("Location unavailable"),
        description: t("Check that location services are on, then try again."),
        tone: "error",
        action: true,
      };
    if (headingUnavailable)
      return {
        icon: "compass-off-outline",
        title: t("Compass sensor unavailable on this device."),
        tone: "muted",
      };
    if (!hasHeading)
      return {
        icon: "compass-outline",
        title: t("Calibrating compass..."),
        description: t(
          "Move your phone in a figure-eight, away from metal or magnets.",
        ),
        busy: true,
        tone: "info",
      };
    if (headingAccuracy !== null && headingAccuracy <= 1)
      return {
        icon: "alert-outline",
        title: t("Compass accuracy is low"),
        description: t(
          "Move your phone in a figure-eight, away from metal or magnets.",
        ),
        tone: "warn",
      };
    if (headingMode === "magnetic")
      return {
        icon: "magnet",
        title: t("Using magnetic north"),
        description: t(
          "True north isn't available yet, so the direction may be off by a few degrees.",
        ),
        tone: "warn",
      };
    return null;
  }, [
    locationStatus,
    headingUnavailable,
    hasHeading,
    headingAccuracy,
    headingMode,
    t,
  ]);

  return (
    <ActiveContext.Provider value={active}>
      <Animated.View
        entering={motionEntering("fadeUp", 0)}
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <FloatingHeader
          topInset={insets.top}
          title={t("Qibla Compass")}
          subtitle={
            cityName ||
            (location ? t("City unavailable") : t("Locating city..."))
          }
          busy={busy}
          onBack={handleBack}
          onRefresh={retry}
          colors={colors}
          t={t}
        />

        <ScrollView
          style={styles.container}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + 78, paddingBottom: insets.bottom + 36 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <CompassDial
            size={compassSize}
            headingSV={headingSV}
            qiblaSV={qiblaSV}
            qiblaBearing={qiblaBearing}
            hasHeading={hasHeading}
            dial={dial}
            store={store}
            t={t}
          />

          <Animated.View entering={FadeInDown.delay(80).duration(380)}>
            <HeadingReadout
              store={store}
              qiblaBearing={qiblaBearing}
              dial={dial}
              colors={colors}
              t={t}
            />
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(240)}>
            <GuidancePill
              store={store}
              qiblaBearing={qiblaBearing}
              dial={dial}
              colors={colors}
              t={t}
            />
          </Animated.View>

          {status && (
            <StatusCard
              status={status}
              colors={colors}
              actionLabel={needsSettings ? t("Open settings") : t("Try again")}
              onAction={needsSettings ? openSettings : retry}
            />
          )}

          {hasSunArc && (
            <Animated.View
              entering={FadeInDown.delay(110).duration(400)}
              style={styles.blockFirst}
            >
              <SunPathCard sky={sky} colors={colors} dial={dial} t={t} />
            </Animated.View>
          )}

          {phase?.nextLabel && (
            <Animated.View
              entering={FadeInDown.delay(140).duration(380)}
              style={hasSunArc ? styles.block : styles.blockFirst}
            >
              <NextPrayerCard phase={phase} colors={colors} dial={dial} t={t} />
            </Animated.View>
          )}

          {schedule && (
            <Animated.View
              entering={FadeInDown.delay(170).duration(380)}
              style={styles.block}
            >
              <PrayerStrip
                schedule={schedule}
                phase={phase}
                colors={colors}
                dial={dial}
                t={t}
              />
            </Animated.View>
          )}

          {schedule && (
            <Animated.View
              entering={FadeInDown.delay(190).duration(380)}
              style={styles.block}
            >
              <PrayerSettingsCard
                settings={prayerSettings}
                onChange={updatePrayerSetting}
                ready={prayerSettingsReady}
                colors={colors}
                t={t}
              />
            </Animated.View>
          )}

          {sky && (
            <Animated.View
              entering={FadeInDown.delay(220).duration(380)}
              style={styles.block}
            >
              <SkyCard
                sky={sky}
                location={location}
                colors={colors}
                dial={dial}
                t={t}
              />
            </Animated.View>
          )}

          <Animated.View
            entering={FadeInDown.delay(240).duration(380)}
            style={[
              styles.statsCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.outlineVariant,
              },
            ]}
          >
            <StatChip
              icon="mosque"
              label={t("Qibla")}
              value={
                qiblaBearing === null ? "—" : `${Math.round(qiblaBearing)}°`
              }
              colors={colors}
            />
            <View
              style={[
                styles.statDivider,
                { backgroundColor: colors.outlineVariant },
              ]}
            />
            <StatChip
              icon="map-marker-outline"
              label={t("GPS")}
              value={
                location?.accuracy != null
                  ? `±${Math.round(location.accuracy)} m`
                  : "—"
              }
              colors={colors}
            />
            <View
              style={[
                styles.statDivider,
                { backgroundColor: colors.outlineVariant },
              ]}
            />
            <StatChip
              icon="gauge"
              label={t("Sensor")}
              value={accuracyLabel ?? "—"}
              colors={colors}
            />
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </ActiveContext.Provider>
  );
};

export default Qibla;

/* ─────────────────────────────── styles ────────────────────────────── */

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    alignItems: "center",
    paddingHorizontal: 18,
  },
  passive: { pointerEvents: "none" },
  block: { width: "100%", marginTop: 12 },
  blockFirst: { width: "100%", marginTop: 22 },

  floatingHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 30,
    paddingHorizontal: 14,
  },
  floatingHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerPill: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  headerTitlePill: {
    flex: 1,
    minHeight: 52,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  headerCity: {
    fontSize: 11.5,
    marginTop: 1,
  },

  dialStage: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
    marginBottom: 14,
  },
  bezel: {
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 8,
  },
  centerContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  halo: { position: "absolute", pointerEvents: "none" },
  haloRing: { borderWidth: 2.5 },
  topPointerWrap: {
    position: "absolute",
    top: -6,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 4,
    elevation: 4,
    pointerEvents: "none",
  },
  topPointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderTopWidth: 14,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },

  readout: { alignItems: "center" },
  readoutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  readoutValue: {
    fontSize: 52,
    fontWeight: "800",
    letterSpacing: -1.8,
    fontVariant: ["tabular-nums"],
  },
  readoutUnit: {
    fontSize: 21,
    fontWeight: "700",
  },
  cardinalBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  cardinalText: {
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  readoutCaption: {
    fontSize: 13,
    marginTop: 4,
    textAlign: "center",
  },

  guidance: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 14,
  },
  guidanceText: {
    fontSize: 14,
    fontWeight: "700",
  },

  sunCard: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 24,
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 16,
    overflow: "hidden",
  },
  sunLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginBottom: 2,
  },
  sunLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  sunTime: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  sunEndpointRight: {
    alignItems: "flex-end",
  },
  sunArcWrap: {
    height: 110,
    marginVertical: 4,
  },
  sunStats: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
    paddingHorizontal: 2,
  },
  sunStat: {
    fontSize: 12.5,
  },
  sunStatCenter: {
    fontSize: 13,
    fontWeight: "800",
  },

  ringBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  nextCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  nextLeft: {
    flex: 1,
    paddingRight: 14,
  },
  nextEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  nextName: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  nextClock: {
    fontSize: 14,
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  countdownText: {
    fontSize: 13,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },

  prayerStrip: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
    marginBottom: 10,
    marginLeft: 4,
  },
  prayerGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  prayerCell: {
    width: "31%",
    flexGrow: 1,
    minWidth: 96,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "transparent",
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 4,
  },
  prayerName: {
    fontSize: 11.5,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  prayerTime: {
    fontSize: 15,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  sunnahTimes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128, 128, 128, 0.25)",
  },
  sunnahTime: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  sunnahTimeText: { flex: 1 },
  sunnahLabel: { fontSize: 10.5, fontWeight: "600" },
  sunnahValue: {
    fontSize: 13,
    fontWeight: "800",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  sunnahDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
    backgroundColor: "rgba(128, 128, 128, 0.25)",
  },

  prayerSettingsCard: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    gap: 14,
  },
  prayerSettingsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  prayerSettingsIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  prayerSettingsHeading: { flex: 1, gap: 2 },
  prayerSettingsTitle: { fontSize: 15, fontWeight: "800" },
  prayerSettingsDescription: { fontSize: 11.5, lineHeight: 16 },
  preferenceMenuWrap: { gap: 7 },
  preferenceLabel: { fontSize: 12, fontWeight: "700" },
  preferenceButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  preferenceValue: { flex: 1, fontSize: 13, fontWeight: "600" },
  preferenceMenu: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    overflow: "hidden",
  },
  preferenceSegments: { flexDirection: "row", gap: 8 },
  preferenceSegment: {
    flex: 1,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 12,
  },
  preferenceSegmentText: { fontSize: 13, fontWeight: "700" },

  skyCard: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
  },
  skyMoon: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  skyMoonText: { flex: 1, marginLeft: 14 },
  skyTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  skySub: {
    fontSize: 13,
    marginTop: 2,
  },
  skyGrid: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  skyChip: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  skyChipLabel: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  skyChipValue: {
    fontSize: 14,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  skyDivider: {
    width: 1,
    height: 42,
  },
  skyPositions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  skyPosition: {
    flex: 1,
    minWidth: 0,
    gap: 5,
    borderRadius: 13,
    padding: 9,
  },
  skyPositionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  skyPositionLabel: { fontSize: 10.5, fontWeight: "700" },
  skyPositionValue: { fontSize: 11, lineHeight: 15, fontVariant: ["tabular-nums"] },

  statsCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 22,
    paddingVertical: 16,
    marginTop: 12,
  },
  statChip: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  statIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  statValue: {
    fontSize: 17,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  statDivider: {
    width: 1,
    height: 44,
  },

  statusCard: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    marginTop: 16,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  statusIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  statusTexts: { flex: 1 },
  statusTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  statusDescription: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 48,
    borderRadius: 14,
    marginTop: 14,
  },
  actionText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
