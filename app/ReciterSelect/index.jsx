import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useDeferredValue,
  memo,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Animated from "react-native-reanimated";
import { motionEntering } from "../../components/AnimationEngine";
import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { Icon, useTheme } from "react-native-paper";
import { createAudioPlayer } from "expo-audio";
import { DownloadTask, File, Directory, Paths } from "expo-file-system";
import { useTranslation } from "react-i18next";
import {
  prepareDownloadNotification,
  updateDownloadNotification,
} from "../../components/downloadNotification";
import {
  AYAH_COUNT,
  RECITERS,
  getAyahAudioUrl,
  getAyahCountForSurah,
  getAyahFileName,
  getReciterById,
} from "../../components/reciters.js";
import { useReciterStore } from "../../components/store/useReciterStore";
import { useReciterDownloadStore } from "../../components/store/useReciterDownloadStore";
import { useAppLanguageStore } from "../../components/store/store";
import { useAppAlert } from "../../components/AppAlertProvider";
import {
  getTextAlignment,
  getWritingDirection,
  getFlexDirection,
} from "../../components/utils/rtlUtils";

const withAlpha = (color, alpha) => {
  if (!color || typeof color !== "string")
    return `rgba(37, 135, 216, ${alpha})`;
  if (color.startsWith("#")) {
    const raw = color.replace("#", "");
    const normalized =
      raw.length === 3
        ? raw
            .split("")
            .map((c) => c + c)
            .join("")
        : raw;
    const r = parseInt(normalized.slice(0, 2), 16);
    const g = parseInt(normalized.slice(2, 4), 16);
    const b = parseInt(normalized.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(37, 135, 216, ${alpha})`;
};

const isNetworkFailure = (error) => {
  const message = String(error?.message || error || "").toLowerCase();
  return /network request failed|failed to fetch|network error|offline|no internet|connection refused|connection reset|unable to resolve host|could not connect|timed out|timeout|dns/.test(
    message,
  );
};

const ensureAudioReachable = async (url, timeoutMs = 15000) => {
  if (!url) return false;
  try {
    const headRes = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (headRes.ok) return true;
    if (
      headRes.status === 405 ||
      headRes.status === 403 ||
      headRes.status === 501
    ) {
      const rangeRes = await fetch(url, {
        method: "GET",
        headers: { Range: "bytes=0-0" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      return Boolean(rangeRes.ok || rangeRes.status === 206);
    }
    return false;
  } catch {
    return false;
  }
};

const BULK_DOWNLOAD_CONCURRENCY = 4;
const AUDIO_SIZE_INDEX_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;
const AUDIO_DOWNLOAD_TIMEOUT_MS = 45000;
const DOWNLOAD_PROGRESS_RENDER_INTERVAL_MS = 300;
const TOTAL_AYAH_COUNT = AYAH_COUNT.reduce((sum, count) => sum + count, 0);
const getReciterDownloadSize = (reciterId) =>
  getReciterById(reciterId)?.downloadSizeBytes ?? null;

const scanDownloadedReciterAyahs = async (reciterId, signal) => {
  const ayahs = new Map();
  const reciterDirectory = new Directory(
    new Directory(Paths.document, "quran-audio"),
    String(reciterId),
  );
  if (!reciterDirectory.exists) return { ayahs, bytes: 0 };

  let scannedDirectories = 0;
  for (const directory of reciterDirectory.list()) {
    if (signal?.aborted) return null;
    if (!(directory instanceof Directory)) continue;

    const surah = Number(directory.name);
    const ayahCount = getAyahCountForSurah(surah);
    if (!Number.isInteger(surah) || ayahCount <= 0) continue;

    for (const file of directory.list()) {
      if (!(file instanceof File)) continue;
      const match = /^(\d{3})(\d{3})\.mp3$/.exec(file.name);
      const fileSurah = Number(match?.[1]);
      const ayah = Number(match?.[2]);
      if (fileSurah !== surah || ayah < 1 || ayah > ayahCount) {
        continue;
      }

      const size = file.size ?? 0;
      if (size > 512) ayahs.set(`${surah}:${ayah}`, size);
    }

    scannedDirectories += 1;
    if (scannedDirectories % 8 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  if (signal?.aborted) return null;
  let bytes = 0;
  for (const size of ayahs.values()) bytes += size;
  return { ayahs, bytes };
};

const createDownloadEstimate = (reciterId, index, status = "ready") => ({
  reciterId,
  status,
  scanned: status === "ready" ? TOTAL_AYAH_COUNT : 0,
  total: TOTAL_AYAH_COUNT,
  remaining: Math.max(0, TOTAL_AYAH_COUNT - (index?.ayahs.size ?? 0)),
  existingCount: index?.ayahs.size ?? 0,
  existingBytes: index?.bytes ?? 0,
  totalBytes: getReciterDownloadSize(reciterId),
});

const updateDownloadedAyahIndex = (indexes, reciterId, surah, ayah, size) => {
  const index = indexes.get(Number(reciterId));
  if (!index) return;

  const key = `${surah}:${ayah}`;
  const previousSize = index.ayahs.get(key);
  if (size > 512) {
    if (previousSize !== size) {
      index.ayahs.set(key, size);
      index.bytes += size - (previousSize ?? 0);
    }
  } else if (previousSize != null) {
    index.ayahs.delete(key);
    index.bytes -= previousSize;
  }
};

const formatDownloadBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const formatDownloadSpeed = (bytesPerSecond) => {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return "0 B/s";
  if (bytesPerSecond < 1024) return `${Math.round(bytesPerSecond)} B/s`;
  if (bytesPerSecond < 1024 * 1024)
    return `${(bytesPerSecond / 1024).toFixed(1)} KB/s`;
  return `${(bytesPerSecond / (1024 * 1024)).toFixed(2)} MB/s`;
};

const getAyahDirectory = (reciterId, surahId) =>
  new Directory(
    new Directory(Paths.document, "quran-audio"),
    String(reciterId),
    String(surahId).padStart(3, "0"),
  );

const getAyahFile = (reciterId, surahId, ayah) =>
  new File(
    getAyahDirectory(reciterId, surahId),
    getAyahFileName(surahId, ayah),
  );

const hasCompleteAyahSizeIndex = (sizes) => {
  if (!sizes) return false;
  for (let surah = 1; surah <= 114; surah += 1) {
    for (let ayah = 1; ayah <= getAyahCountForSurah(surah); ayah += 1) {
      const size = sizes.get(getAyahFileName(surah, ayah));
      if (!Number.isFinite(size) || size <= 0) return false;
    }
  }
  return true;
};

const fetchReciterAudioSizes = async (reciterId, signal) => {
  const cacheKey = `quran_audio_size_index_v1_${reciterId}`;
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const cachedIndex = JSON.parse(cached);
      const cacheAge = Date.now() - cachedIndex.fetchedAt;
      if (
        cacheAge >= 0 &&
        cacheAge < AUDIO_SIZE_INDEX_CACHE_TTL &&
        cachedIndex.sizes
      ) {
        const sizes = new Map(Object.entries(cachedIndex.sizes));
        for (const [name, size] of sizes) sizes.set(name, Number(size));
        if (hasCompleteAyahSizeIndex(sizes)) return sizes;
      }
    }
  } catch {}

  const sampleUrl = getAyahAudioUrl(reciterId, 1, 1);
  if (!sampleUrl || signal?.aborted) return null;
  const directoryUrl = sampleUrl.slice(0, sampleUrl.lastIndexOf("/") + 1);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const abortFromSignal = () => controller.abort();
  if (signal?.aborted) {
    controller.abort();
  } else {
    signal?.addEventListener("abort", abortFromSignal, { once: true });
  }
  let response;
  try {
    response = await fetch(directoryUrl, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortFromSignal);
  }
  if (!response.ok) throw new Error("Audio size index unavailable");

  const html = await response.text();
  const sizes = new Map();
  const rowPattern = /<tr class="file">([\s\S]*?)<\/tr>/g;
  let row;
  while ((row = rowPattern.exec(html)) !== null) {
    const name = row[1].match(/<span class="name">(\d{6}\.mp3)<\/span>/)?.[1];
    const size = Number(row[1].match(/<td data-order="(\d+)"/)?.[1]);
    if (name && Number.isFinite(size) && size > 0) sizes.set(name, size);
  }

  if (hasCompleteAyahSizeIndex(sizes)) {
    AsyncStorage.setItem(
      cacheKey,
      JSON.stringify({
        fetchedAt: Date.now(),
        sizes: Object.fromEntries(sizes),
      }),
    ).catch(() => {});
  }
  return sizes;
};

const prepareReciterDownloads = async (
  reciterId,
  onProgress,
  signal,
  { removeIncompleteFiles = true } = {},
) => {
  const total = TOTAL_AYAH_COUNT;
  const tasks = [];
  const localFiles = new Map();
  const downloadedAyahs = new Map();
  const sizesController = new AbortController();
  const abortSizeLookup = () => sizesController.abort();
  if (signal?.aborted) {
    sizesController.abort();
  } else {
    signal?.addEventListener("abort", abortSizeLookup, { once: true });
  }
  const sizesPromise = fetchReciterAudioSizes(
    reciterId,
    sizesController.signal,
  ).catch(() => null);
  let existingCount = 0;
  let existingBytes = 0;
  let scanned = 0;

  const reciterDirectory = new Directory(
    new Directory(Paths.document, "quran-audio"),
    String(reciterId),
  );
  const surahDirectories = new Map();
  if (signal?.aborted) return null;
  if (reciterDirectory.exists) {
    for (const entry of reciterDirectory.list()) {
      if (entry instanceof Directory) {
        surahDirectories.set(entry.name, entry);
      }
    }
  }

  for (let surah = 1; surah <= 114; surah += 1) {
    if (signal?.aborted) return null;
    const surahKey = String(surah).padStart(3, "0");
    const directory = surahDirectories.get(surahKey);
    if (directory) {
      for (const file of directory.list()) {
        if (!(file instanceof File) || !file.name.endsWith(".mp3")) continue;
        const match = /^(\d{3})(\d{3})\.mp3$/.exec(file.name);
        const fileSurah = Number(match?.[1]);
        const ayah = Number(match?.[2]);
        if (
          fileSurah !== surah ||
          ayah < 1 ||
          ayah > getAyahCountForSurah(surah)
        ) {
          continue;
        }
        const fileSize = file.size ?? 0;
        if (fileSize > 512) {
          const key = `${surah}:${ayah}`;
          localFiles.set(key, { file, size: fileSize });
          existingCount += 1;
          existingBytes += fileSize;
        }
      }
    }

    for (let ayah = 1; ayah <= getAyahCountForSurah(surah); ayah += 1) {
      if (!localFiles.has(`${surah}:${ayah}`)) {
        tasks.push({ surah, ayah });
      }
      scanned += 1;
    }
    if (surah % 8 === 0 || surah === 114) {
      onProgress?.({
        stage: "scanning",
        scanned,
        total,
        existingCount,
        existingBytes,
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  if (signal?.aborted) return null;
  if (tasks.length === 0) {
    sizesController.abort();
    signal?.removeEventListener("abort", abortSizeLookup);
    for (const [key, file] of localFiles) {
      downloadedAyahs.set(key, file.size);
    }
    return {
      reciterId,
      tasks,
      existingCount,
      existingBytes,
      total,
      totalBytes: getReciterDownloadSize(reciterId) ?? existingBytes,
      sizes: null,
      downloadedAyahs,
    };
  }

  onProgress?.({
    stage: "loadingSizes",
    scanned: total,
    total,
    existingCount,
    existingBytes,
  });
  let sizes;
  try {
    sizes = await sizesPromise;
  } finally {
    signal?.removeEventListener("abort", abortSizeLookup);
  }
  if (signal?.aborted) return null;

  if (sizes) {
    tasks.length = 0;
    existingCount = 0;
    existingBytes = 0;
    downloadedAyahs.clear();
    for (let surah = 1; surah <= 114; surah += 1) {
      if (signal?.aborted) return null;
      for (let ayah = 1; ayah <= getAyahCountForSurah(surah); ayah += 1) {
        const key = `${surah}:${ayah}`;
        const localFile = localFiles.get(key);
        const expectedSize = sizes.get(getAyahFileName(surah, ayah));
        const isComplete =
          localFile &&
          (expectedSize == null
            ? localFile.size > 512
            : localFile.size === expectedSize);

        if (isComplete) {
          existingCount += 1;
          existingBytes += localFile.size;
          downloadedAyahs.set(key, localFile.size);
        } else {
          if (localFile && removeIncompleteFiles) {
            try {
              localFile.file.delete();
            } catch {}
          }
          tasks.push({ surah, ayah });
        }
      }
      if (surah % 8 === 0 || surah === 114) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
  } else {
    for (const [key, file] of localFiles) {
      downloadedAyahs.set(key, file.size);
    }
  }

  let totalBytes = getReciterDownloadSize(reciterId);
  let isTotalBytesKnown = Number.isFinite(totalBytes) && totalBytes > 0;
  if (!isTotalBytesKnown && hasCompleteAyahSizeIndex(sizes)) {
    totalBytes = 0;
    isTotalBytesKnown = true;
    for (let surah = 1; surah <= 114; surah += 1) {
      if (signal?.aborted) return null;
      for (let ayah = 1; ayah <= getAyahCountForSurah(surah); ayah += 1) {
        totalBytes += sizes.get(getAyahFileName(surah, ayah));
      }
      if (surah % 8 === 0 || surah === 114) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
  }

  return {
    reciterId,
    tasks,
    existingCount,
    existingBytes,
    total,
    totalBytes: isTotalBytesKnown ? totalBytes : null,
    sizes,
    downloadedAyahs,
  };
};

// ─── Header: Currently Selected Reciter ──────────────────────────────────────

const SelectedReciterCard = memo(
  ({
    selectedVariant,
    isPlaying,
    isLoading,
    onTogglePreview,
    themeColors,
    flexDir,
    textAlign,
    writingDir,
    t,
  }) => {
    if (!selectedVariant) return null;

    const { progressColor, textColor } = themeColors;

    return (
      <View
        style={[
          styles.headerCard,
          {
            backgroundColor: withAlpha(progressColor, 0.09),
            borderColor: withAlpha(progressColor, 0.28),
          },
        ]}
      >
        <View style={[styles.headerTopRow, { flexDirection: flexDir }]}>
          <View
            style={[
              styles.activePill,
              { backgroundColor: progressColor, flexDirection: flexDir },
            ]}
          >
            <View style={styles.activeDot} />
            <Text style={styles.activePillText}>{t("Currently selected")}</Text>
          </View>
        </View>

        <View style={[styles.headerContent, { flexDirection: flexDir }]}>
          <View style={styles.textDetails}>
            <Text
              style={[
                styles.headerReciterName,
                { color: textColor, textAlign, writingDirection: writingDir },
              ]}
              numberOfLines={1}
            >
              {selectedVariant.name}
            </Text>
            <View
              style={[
                styles.badgeRow,
                { flexDirection: flexDir, marginTop: 6 },
              ]}
            >
              <View
                style={[
                  styles.badge,
                  { backgroundColor: withAlpha(progressColor, 0.16) },
                ]}
              >
                <Icon source="tune-variant" size={12} color={progressColor} />
                <Text style={[styles.badgeText, { color: progressColor }]}>
                  {selectedVariant.bitrate}
                </Text>
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => onTogglePreview(selectedVariant.id)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              isPlaying ? t("Pause preview") : t("Play preview")
            }
            style={({ pressed }) => [
              styles.headerPreviewBtn,
              { backgroundColor: progressColor },
              pressed && styles.pressedScale,
            ]}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Icon
                source={isPlaying ? "pause" : "play"}
                size={22}
                color="#FFF"
              />
            )}
          </Pressable>
        </View>
      </View>
    );
  },
);
SelectedReciterCard.displayName = "SelectedReciterCard";

// ─── Deduplicated Reciter Card Component ─────────────────────────────────────

const ReciterCard = memo(
  ({
    group,
    selectedReciterId,
    playingId,
    loadingId,
    onSelectVariant,
    onTogglePreview,
    themeColors,
    flexDir,
    textAlign,
    writingDir,
  }) => {
    const { progressColor, textColor, primaryColor, outlineColor } =
      themeColors;

    const activeVariant = group.variants.find(
      (v) => v.id === selectedReciterId,
    );
    const isSelected = Boolean(activeVariant);

    const previewVariant = activeVariant || group.variants[0];
    const isPlaying = playingId === previewVariant.id;
    const isLoading = loadingId === previewVariant.id;

    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: primaryColor,
            borderColor: isSelected
              ? progressColor
              : withAlpha(outlineColor || "#000", 0.1),
            borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth,
          },
          isSelected && {
            shadowColor: progressColor,
            shadowOpacity: 0.12,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 3,
          },
        ]}
      >
        <View style={[styles.cardContent, { flexDirection: flexDir }]}>
          <Pressable
            onPress={() => onSelectVariant(previewVariant.id)}
            hitSlop={6}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            style={[
              styles.radioCircle,
              {
                borderColor: isSelected
                  ? progressColor
                  : withAlpha(textColor, 0.28),
                backgroundColor: isSelected ? progressColor : "transparent",
              },
            ]}
          >
            {isSelected && <Icon source="check" size={13} color="#FFF" />}
          </Pressable>

          <View style={styles.textDetails}>
            <Pressable
              onPress={() => onSelectVariant(previewVariant.id)}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.reciterName,
                  {
                    color: textColor,
                    textAlign,
                    writingDirection: writingDir,
                    fontWeight: isSelected ? "700" : "600",
                  },
                ]}
                numberOfLines={1}
              >
                {group.name}
              </Text>
            </Pressable>

            <View
              style={[
                styles.badgeRow,
                { flexDirection: flexDir, flexWrap: "wrap", marginTop: 8 },
              ]}
            >
              {group.variants.map((variant) => {
                const isQualitySelected = variant.id === selectedReciterId;
                return (
                  <Pressable
                    key={String(variant.id)}
                    onPress={() => onSelectVariant(variant.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isQualitySelected }}
                    style={({ pressed }) => [
                      styles.qualityChip,
                      {
                        backgroundColor: isQualitySelected
                          ? progressColor
                          : withAlpha(progressColor, 0.1),
                        borderColor: isQualitySelected
                          ? progressColor
                          : withAlpha(progressColor, 0.22),
                      },
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.qualityChipText,
                        { color: isQualitySelected ? "#FFF" : progressColor },
                      ]}
                    >
                      {variant.bitrate}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              onTogglePreview(previewVariant.id);
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={isPlaying ? "Pause preview" : "Play preview"}
            style={({ pressed }) => [
              styles.previewBtn,
              {
                backgroundColor: isPlaying
                  ? progressColor
                  : withAlpha(progressColor, 0.12),
              },
              pressed && styles.pressedScale,
            ]}
          >
            {isLoading ? (
              <ActivityIndicator
                size="small"
                color={isPlaying ? "#FFF" : progressColor}
              />
            ) : (
              <Icon
                source={isPlaying ? "pause" : "play"}
                size={20}
                color={isPlaying ? "#FFF" : progressColor}
              />
            )}
          </Pressable>
        </View>
      </View>
    );
  },
);
ReciterCard.displayName = "ReciterCard";

// ─── Empty Search State ──────────────────────────────────────────────────────

const EmptySearchState = memo(({ themeColors, textAlign, writingDir, t }) => (
  <View style={styles.emptyState}>
    <View
      style={[
        styles.emptyIconWrap,
        { backgroundColor: withAlpha(themeColors.progressColor, 0.1) },
      ]}
    >
      <Icon
        source="magnify"
        size={28}
        color={withAlpha(themeColors.progressColor, 0.7)}
      />
    </View>
    <Text
      style={[
        styles.emptyTitle,
        {
          color: themeColors.textColor,
          textAlign,
          writingDirection: writingDir,
        },
      ]}
    >
      {t("No reciters found") || "No reciters found"}
    </Text>
    <Text
      style={[
        styles.emptySubtitle,
        {
          color: withAlpha(themeColors.textColor, 0.55),
          textAlign,
          writingDirection: writingDir,
        },
      ]}
    >
      {t("Try a different name or quality") ||
        "Try a different name or quality"}
    </Text>
  </View>
));
EmptySearchState.displayName = "EmptySearchState";

// ─── Main Screen ─────────────────────────────────────────────────────────────

const ReciterSelectScreen = ({ navigation }) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useAppLanguageStore();
  const { reciterId, setReciterId } = useReciterStore();
  const { showAlert, showToast } = useAppAlert();
  const bulkDownload = useReciterDownloadStore((state) => state.bulkDownload);
  const setBulkDownload = useReciterDownloadStore(
    (state) => state.setBulkDownload,
  );
  const activeDownloads = useReciterDownloadStore(
    (state) => state.activeDownloads,
  );
  const setActiveDownloads = useReciterDownloadStore(
    (state) => state.setActiveDownloads,
  );
  const setDownloadControls = useReciterDownloadStore(
    (state) => state.setControls,
  );

  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [playingId, setPlayingId] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [isDeletingAudio, setIsDeletingAudio] = useState(false);
  const [downloadEstimate, setDownloadEstimate] = useState({
    reciterId,
    status: "idle",
    scanned: 0,
    total: TOTAL_AYAH_COUNT,
    remaining: TOTAL_AYAH_COUNT,
    existingCount: 0,
    existingBytes: 0,
    totalBytes: getReciterDownloadSize(reciterId),
  });
  const playerRef = useRef(null);
  const listenerRef = useRef(null);
  const previewRequestRef = useRef(0);
  const previewTimeoutRef = useRef(null);
  const downloadQueueRef = useRef([]);
  const failedDownloadsRef = useRef([]);
  const activeDownloadsRef = useRef(new Map());
  const downloadControllersRef = useRef(new Map());
  const downloadControlRef = useRef({
    paused: false,
    cancelled: false,
    running: false,
  });
  const downloadBytesRef = useRef(0);
  const sessionBytesRef = useRef(0);
  const speedSamplesRef = useRef([]);
  const downloadStartTimeRef = useRef(0);
  const lastProgressRenderRef = useRef(0);
  const isScreenMountedRef = useRef(true);
  const downloadOwnerRef = useRef(false);
  const downloadOwnerIdRef = useRef({});
  const preflightRef = useRef(null);
  const preflightRunRef = useRef(0);
  const preflightAbortRef = useRef(null);
  const downloadedAyahIndexesRef = useRef(new Map());
  const estimateScanRunRef = useRef(0);
  const estimateScanAbortRef = useRef(null);
  const downloadNotificationTitleRef = useRef("Quran audio download");
  const notificationCompletedRef = useRef(0);
  const notificationTotalRef = useRef(0);
  const downloadControlActionsRef = useRef(null);

  const flexDir = getFlexDirection(language);
  const textAlign = getTextAlignment(language);
  const writingDir = getWritingDirection(language);

  const themeColors = useMemo(
    () => ({
      progressColor:
        theme.colors.progressColor || theme.colors.primary || "#2587D8",
      textColor: theme.colors.textColor || theme.colors.onSurface || "#111111",
      primaryColor: theme.colors.surface || theme.colors.primary || "#FFFFFF",
      backgroundColor: theme.colors.background || "#F5F7FA",
      outlineColor:
        theme.colors.outline ||
        theme.colors.outlineVariant ||
        "rgba(17, 17, 17, 0.12)",
      dangerColor: theme.colors.error || "#B3261E",
    }),
    [theme],
  );

  const groupedReciters = useMemo(() => {
    const map = new Map();
    (RECITERS || []).forEach((r) => {
      const normalizedKey = (r.name || "").trim().toLowerCase();
      if (!map.has(normalizedKey)) {
        map.set(normalizedKey, {
          name: r.name,
          variants: [],
        });
      }
      map.get(normalizedKey).variants.push(r);
    });

    return Array.from(map.values()).map((group) => ({
      ...group,
      variants: group.variants.sort((a, b) => {
        const bitA = parseInt(a.bitrate, 10) || 0;
        const bitB = parseInt(b.bitrate, 10) || 0;
        return bitB - bitA;
      }),
    }));
  }, []);

  const selectedVariant = useMemo(() => {
    return (RECITERS || []).find((r) => r.id === reciterId) || RECITERS?.[0];
  }, [reciterId]);

  const stopAudio = useCallback((preserveRequest = false) => {
    if (!preserveRequest) {
      previewRequestRef.current += 1;
    }
    if (previewTimeoutRef.current) {
      clearTimeout(previewTimeoutRef.current);
      previewTimeoutRef.current = null;
    }

    const activePlayer = playerRef.current;
    const activeListener = listenerRef.current;

    playerRef.current = null;
    listenerRef.current = null;

    if (activeListener) {
      try {
        if (typeof activeListener.remove === "function") {
          activeListener.remove();
        }
      } catch (_) {}
    }

    if (activePlayer) {
      try {
        if (activePlayer.playing) {
          activePlayer.pause();
        }
      } catch (_) {}

      try {
        activePlayer.release();
      } catch (_) {}
    }

    setPlayingId(null);
    setLoadingId(null);
  }, []);

  const showPreviewError = useCallback(
    (error) => {
      if (isNetworkFailure(error)) {
        showAlert(
          t("No internet connection") || "No internet connection",
          t("Connect to the internet to preview reciters") ||
            "Connect to the internet to preview reciters",
        );
        return;
      }
      showAlert(
        t("Error") || "Error",
        t("Unable to play reciter preview") || "Unable to play reciter preview",
      );
    },
    [showAlert, t],
  );

  const ensurePreviewFile = useCallback(async (reciterIdValue, previewUrl) => {
    if (!previewUrl) throw new Error("Invalid reciter preview URL");

    const previewDir = new Directory(Paths.document, "reciter-preview");
    if (!previewDir.exists) {
      previewDir.create({ intermediates: true });
    }

    const previewFile = new File(previewDir, `preview-${reciterIdValue}.mp3`);
    if (previewFile.exists && (previewFile.size ?? 0) > 512) {
      return previewFile.uri;
    }

    const downloaded = await File.downloadFileAsync(previewUrl, previewDir, {
      idempotent: true,
    });
    const finalFile = new File(downloaded.uri);
    if (!finalFile.exists || (finalFile.size ?? 0) < 512) {
      throw new Error("Preview audio could not be downloaded");
    }

    if (downloaded.uri !== previewFile.uri && previewFile.exists) {
      try {
        previewFile.delete();
      } catch {}
    }

    const renamed = new File(downloaded.uri);
    if (renamed.exists) {
      const targetUri = previewFile.uri;
      const fallback = new File(targetUri);
      if (!fallback.exists) {
        renamed.move(previewFile);
      }
      return previewFile.uri;
    }

    return downloaded.uri;
  }, []);

  useEffect(() => {
    isScreenMountedRef.current = true;
    return () => {
      isScreenMountedRef.current = false;
      preflightRunRef.current += 1;
      preflightAbortRef.current?.abort();
      estimateScanRunRef.current += 1;
      estimateScanAbortRef.current?.abort();
      if (
        useReciterDownloadStore.getState().bulkDownload.status === "preparing"
      ) {
        setBulkDownload((current) => ({ ...current, status: "idle" }));
      }
      stopAudio();
    };
  }, [setBulkDownload, stopAudio]);

  const prepareDownloads = useCallback(async () => {
    if (preflightAbortRef.current || !isScreenMountedRef.current) return null;
    estimateScanRunRef.current += 1;
    estimateScanAbortRef.current?.abort();
    estimateScanAbortRef.current = null;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (!isScreenMountedRef.current) return null;
    const runId = ++preflightRunRef.current;
    const controller = new AbortController();
    preflightAbortRef.current = controller;
    preflightRef.current = null;
    const total = TOTAL_AYAH_COUNT;

    setDownloadEstimate({
      reciterId,
      status: "scanning",
      scanned: 0,
      total,
      remaining: total,
      existingCount: 0,
      existingBytes: 0,
      totalBytes: getReciterDownloadSize(reciterId),
    });
    setBulkDownload((current) => ({
      ...current,
      reciterId,
      status: "preparing",
      total,
      completed: 0,
      failed: 0,
      transferredBytes: 0,
      totalBytes: getReciterDownloadSize(reciterId),
      speed: 0,
    }));

    try {
      const prepared = await prepareReciterDownloads(
        reciterId,
        (progress) => {
          if (
            runId !== preflightRunRef.current ||
            !isScreenMountedRef.current
          ) {
            return;
          }
          setDownloadEstimate({
            reciterId,
            status: progress.stage,
            scanned: progress.scanned,
            total: progress.total,
            remaining: progress.total - progress.existingCount,
            existingCount: progress.existingCount,
            existingBytes: progress.existingBytes,
            totalBytes: getReciterDownloadSize(reciterId),
          });
          if (progress.stage === "loadingSizes") {
            downloadBytesRef.current = progress.existingBytes;
            sessionBytesRef.current = 0;
            setBulkDownload((current) => ({
              ...current,
              status: "preparing",
              total: progress.total,
              completed: progress.existingCount,
              transferredBytes: progress.existingBytes,
              totalBytes: getReciterDownloadSize(reciterId),
              speed: 0,
            }));
          }
        },
        controller.signal,
      );
      if (
        !prepared ||
        runId !== preflightRunRef.current ||
        !isScreenMountedRef.current
      ) {
        return null;
      }

      preflightRef.current = prepared;
      downloadBytesRef.current = prepared.existingBytes;
      sessionBytesRef.current = 0;
      downloadedAyahIndexesRef.current.set(reciterId, {
        ayahs: prepared.downloadedAyahs,
        bytes: prepared.existingBytes,
      });
      setDownloadEstimate({
        ...createDownloadEstimate(reciterId, {
          ayahs: prepared.downloadedAyahs,
          bytes: prepared.existingBytes,
        }),
        remaining: prepared.tasks.length,
      });
      setBulkDownload({
        reciterId,
        status: prepared.tasks.length ? "idle" : "complete",
        total: prepared.total,
        completed: prepared.existingCount,
        failed: 0,
        transferredBytes: prepared.existingBytes,
        totalBytes: getReciterDownloadSize(reciterId) ?? prepared.totalBytes,
        speed: 0,
      });
      return prepared;
    } catch (error) {
      if (
        runId !== preflightRunRef.current ||
        !isScreenMountedRef.current ||
        controller.signal.aborted
      ) {
        return null;
      }
      console.error("Unable to prepare reciter downloads:", error);
      setDownloadEstimate((current) => ({
        ...current,
        reciterId,
        status: "error",
      }));
      setBulkDownload((current) => ({ ...current, status: "idle" }));
      return null;
    } finally {
      if (preflightAbortRef.current === controller) {
        preflightAbortRef.current = null;
      }
    }
  }, [reciterId, setBulkDownload]);

  useEffect(() => {
    const cachedIndex = downloadedAyahIndexesRef.current.get(reciterId);
    if (cachedIndex) {
      setDownloadEstimate(createDownloadEstimate(reciterId, cachedIndex));
      return undefined;
    }

    const controller = new AbortController();
    const runId = ++estimateScanRunRef.current;
    estimateScanAbortRef.current = controller;
    const isCurrentScan = () =>
      runId === estimateScanRunRef.current &&
      !controller.signal.aborted &&
      isScreenMountedRef.current;

    setDownloadEstimate(createDownloadEstimate(reciterId, null, "checking"));
    scanDownloadedReciterAyahs(reciterId, controller.signal)
      .then((index) => {
        if (!index || !isCurrentScan()) return;
        downloadedAyahIndexesRef.current.set(reciterId, index);
        setDownloadEstimate(createDownloadEstimate(reciterId, index));
      })
      .catch((error) => {
        if (!isCurrentScan()) return;
        console.error("Unable to check downloaded reciter audio:", error);
        setDownloadEstimate((current) => ({
          ...current,
          reciterId,
          status: "error",
        }));
      })
      .finally(() => {
        if (estimateScanAbortRef.current === controller) {
          estimateScanAbortRef.current = null;
        }
      });

    return () => {
      if (estimateScanAbortRef.current === controller) {
        estimateScanRunRef.current += 1;
        controller.abort();
        estimateScanAbortRef.current = null;
      }
    };
  }, [reciterId]);

  const getDownloadNotificationPercent = useCallback(() => {
    const totalBytes = preflightRef.current?.totalBytes;
    if (totalBytes > 0) {
      return (downloadBytesRef.current / totalBytes) * 100;
    }

    const activeProgress = Array.from(
      activeDownloadsRef.current.values(),
    ).reduce((sum, task) => sum + (task.progress || 0), 0);
    return (
      ((notificationCompletedRef.current + activeProgress) /
        Math.max(1, notificationTotalRef.current)) *
      100
    );
  }, []);

  const updateDownloadProgress = useCallback(
    (task, bytesWritten, totalBytes, forceRender = false) => {
      const key = `${task.surah}:${task.ayah}`;
      const previous = activeDownloadsRef.current.get(key);
      const written = Math.max(0, Number(bytesWritten) || 0);
      const delta = Math.max(0, written - (previous?.bytesWritten || 0));
      const now = Date.now();

      if (delta > 0) {
        downloadBytesRef.current += delta;
        sessionBytesRef.current += delta;
        speedSamplesRef.current.push({ at: now, bytes: delta });
      }

      while (
        speedSamplesRef.current.length > 0 &&
        now - speedSamplesRef.current[0].at > 4000
      ) {
        speedSamplesRef.current.shift();
      }

      const sampleWindow = speedSamplesRef.current;
      const currentSpeed =
        sampleWindow.length > 0
          ? sampleWindow.reduce((sum, sample) => sum + sample.bytes, 0) /
            Math.max(1, (now - sampleWindow[0].at) / 1000)
          : 0;

      activeDownloadsRef.current.set(key, {
        ...task,
        bytesWritten: written,
        totalBytes: totalBytes || previous?.totalBytes || 0,
        progress:
          totalBytes > 0
            ? Math.min(1, written / totalBytes)
            : previous?.progress || 0,
      });
      updateDownloadNotification({
        title: downloadNotificationTitleRef.current,
        percent: getDownloadNotificationPercent(),
        completed: notificationCompletedRef.current,
        total: notificationTotalRef.current,
        downloadedBytes: downloadBytesRef.current,
        totalBytes: preflightRef.current?.totalBytes,
      });
      if (
        !forceRender &&
        now - lastProgressRenderRef.current <
          DOWNLOAD_PROGRESS_RENDER_INTERVAL_MS
      ) {
        return;
      }
      lastProgressRenderRef.current = now;
      const downloads = Array.from(activeDownloadsRef.current.values());
      setActiveDownloads(downloads);
      setBulkDownload((current) => ({
        ...current,
        transferredBytes: downloadBytesRef.current,
        speed: currentSpeed,
      }));
    },
    [getDownloadNotificationPercent, setActiveDownloads, setBulkDownload],
  );

  const runBulkDownloads = useCallback(async () => {
    const control = downloadControlRef.current;
    if (control.running) return;
    control.running = true;
    control.paused = false;
    control.cancelled = false;
    downloadStartTimeRef.current = Date.now();
    sessionBytesRef.current = 0;
    speedSamplesRef.current = [];
    setBulkDownload((current) => ({ ...current, status: "downloading" }));
    await updateDownloadNotification({
      title: downloadNotificationTitleRef.current,
      percent: getDownloadNotificationPercent(),
      completed: notificationCompletedRef.current,
      total: notificationTotalRef.current,
      downloadedBytes: downloadBytesRef.current,
      totalBytes: preflightRef.current?.totalBytes,
    });

    const worker = async () => {
      while (!control.paused && !control.cancelled) {
        const task = downloadQueueRef.current.shift();
        if (!task) return;
        const url = getAyahAudioUrl(reciterId, task.surah, task.ayah);
        const directory = getAyahDirectory(reciterId, task.surah);
        const destination = getAyahFile(reciterId, task.surah, task.ayah);
        const taskKey = `${task.surah}:${task.ayah}`;
        const expectedSize = preflightRef.current?.sizes?.get(
          getAyahFileName(task.surah, task.ayah),
        );
        let controller;
        let downloadTask;
        let timeout;
        let timedOut = false;

        try {
          if (!url) throw new Error("Invalid reciter or ayah");
          if (!directory.exists) directory.create({ intermediates: true });
          const existingSize = destination.exists ? (destination.size ?? 0) : 0;
          if (
            existingSize > 512 &&
            (expectedSize == null || existingSize === expectedSize)
          ) {
            updateDownloadedAyahIndex(
              downloadedAyahIndexesRef.current,
              reciterId,
              task.surah,
              task.ayah,
              existingSize,
            );
            updateDownloadProgress(task, existingSize, existingSize);
            setBulkDownload((current) => ({
              ...current,
              completed: Math.min(current.total, current.completed + 1),
            }));
            notificationCompletedRef.current += 1;
            activeDownloadsRef.current.delete(taskKey);
            updateDownloadNotification({
              title: downloadNotificationTitleRef.current,
              percent: getDownloadNotificationPercent(),
              completed: notificationCompletedRef.current,
              total: notificationTotalRef.current,
              downloadedBytes: downloadBytesRef.current,
              totalBytes: preflightRef.current?.totalBytes,
            });
            continue;
          }
          if (destination.exists) destination.delete();

          controller = new AbortController();
          downloadControllersRef.current.set(taskKey, controller);
          timeout = setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, AUDIO_DOWNLOAD_TIMEOUT_MS);
          activeDownloadsRef.current.set(taskKey, {
            ...task,
            progress: 0,
            bytesWritten: 0,
            totalBytes: 0,
          });
          setActiveDownloads(Array.from(activeDownloadsRef.current.values()));

          downloadTask = new DownloadTask(url, destination, {
            sessionType: "background",
            signal: controller.signal,
            onProgress: (progress) =>
              updateDownloadProgress(
                task,
                progress?.bytesWritten,
                progress?.totalBytes,
              ),
          });
          const downloadedFile = await downloadTask.downloadAsync();
          if (!downloadedFile) throw new Error("Audio download was paused");
          const finalSize = downloadedFile.size ?? 0;
          if (
            !downloadedFile.exists ||
            finalSize <= 512 ||
            (expectedSize != null && finalSize !== expectedSize)
          ) {
            throw new Error("Audio file is incomplete");
          }
          updateDownloadProgress(task, finalSize, finalSize, true);
          if (downloadedFile.uri !== destination.uri) {
            if (destination.exists) destination.delete();
            downloadedFile.move(destination);
          }
          updateDownloadedAyahIndex(
            downloadedAyahIndexesRef.current,
            reciterId,
            task.surah,
            task.ayah,
            finalSize,
          );
          setBulkDownload((current) => ({
            ...current,
            completed: Math.min(current.total, current.completed + 1),
          }));
          notificationCompletedRef.current += 1;
          activeDownloadsRef.current.delete(taskKey);
          updateDownloadNotification({
            title: downloadNotificationTitleRef.current,
            percent: getDownloadNotificationPercent(),
            completed: notificationCompletedRef.current,
            total: notificationTotalRef.current,
            downloadedBytes: downloadBytesRef.current,
            totalBytes: preflightRef.current?.totalBytes,
          });
        } catch {
          const wasAborted = controller?.signal.aborted;
          if (destination.exists) {
            try {
              destination.delete();
              updateDownloadedAyahIndex(
                downloadedAyahIndexesRef.current,
                reciterId,
                task.surah,
                task.ayah,
                0,
              );
            } catch {}
          }
          const incompleteBytes =
            activeDownloadsRef.current.get(taskKey)?.bytesWritten || 0;
          if (incompleteBytes > 0) {
            downloadBytesRef.current = Math.max(
              preflightRef.current?.existingBytes || 0,
              downloadBytesRef.current - incompleteBytes,
            );
            setBulkDownload((current) => ({
              ...current,
              transferredBytes: downloadBytesRef.current,
            }));
          }
          if (wasAborted && control.paused && !control.cancelled) {
            downloadQueueRef.current.unshift(task);
          } else if ((!wasAborted || timedOut) && !control.cancelled) {
            failedDownloadsRef.current.push(task);
            setBulkDownload((current) => ({
              ...current,
              failed: failedDownloadsRef.current.length,
            }));
          }
        } finally {
          if (timeout) clearTimeout(timeout);
          downloadTask?.release();
          downloadControllersRef.current.delete(taskKey);
          activeDownloadsRef.current.delete(taskKey);
          setActiveDownloads(Array.from(activeDownloadsRef.current.values()));
        }
      }
    };

    await Promise.all(
      Array.from({ length: BULK_DOWNLOAD_CONCURRENCY }, () => worker()),
    );
    control.running = false;
    if (control.cancelled) {
      await updateDownloadNotification({
        title: downloadNotificationTitleRef.current,
        percent: getDownloadNotificationPercent(),
        completed: notificationCompletedRef.current,
        total: notificationTotalRef.current,
        downloadedBytes: downloadBytesRef.current,
        totalBytes: preflightRef.current?.totalBytes,
        cancelled: true,
      });
      setBulkDownload((current) => ({
        ...current,
        status: "idle",
        failed: 0,
        speed: 0,
      }));
      if (
        useReciterDownloadStore.getState().controls?.ownerId ===
        downloadOwnerIdRef.current
      ) {
        setDownloadControls(null);
      }
      downloadOwnerRef.current = false;
      control.cancelled = false;
    } else if (control.paused) {
      await updateDownloadNotification({
        title: downloadNotificationTitleRef.current,
        percent: getDownloadNotificationPercent(),
        completed: notificationCompletedRef.current,
        total: notificationTotalRef.current,
        downloadedBytes: downloadBytesRef.current,
        totalBytes: preflightRef.current?.totalBytes,
        paused: true,
      });
      setBulkDownload((current) => ({ ...current, status: "paused" }));
    } else {
      const hadFailures = failedDownloadsRef.current.length > 0;
      await updateDownloadNotification({
        title: hadFailures
          ? "Quran audio download finished with errors"
          : downloadNotificationTitleRef.current,
        percent: 100,
        completed: notificationCompletedRef.current,
        total: notificationTotalRef.current,
        downloadedBytes: downloadBytesRef.current,
        totalBytes: preflightRef.current?.totalBytes,
        finished: true,
        failed: failedDownloadsRef.current.length,
      });
      setBulkDownload((current) => ({
        ...current,
        status: hadFailures ? "error" : "complete",
        failed: failedDownloadsRef.current.length,
      }));
      if (
        !hadFailures &&
        useReciterDownloadStore.getState().controls?.ownerId ===
          downloadOwnerIdRef.current
      ) {
        setDownloadControls(null);
      }
    }
    const downloadedIndex = downloadedAyahIndexesRef.current.get(reciterId);
    if (downloadedIndex && isScreenMountedRef.current) {
      setDownloadEstimate(createDownloadEstimate(reciterId, downloadedIndex));
    }
    setActiveDownloads([]);
  }, [
    getDownloadNotificationPercent,
    reciterId,
    setBulkDownload,
    setActiveDownloads,
    setDownloadControls,
    updateDownloadProgress,
  ]);

  const startBulkDownload = useCallback(async () => {
    if (bulkDownload.status === "downloading") return;
    if (bulkDownload.status === "paused") {
      const controls = useReciterDownloadStore.getState().controls;
      if (
        controls?.ownerId &&
        controls.ownerId !== downloadOwnerIdRef.current
      ) {
        controls.resume?.();
      } else {
        downloadOwnerRef.current = true;
        if (downloadControlActionsRef.current) {
          setDownloadControls({
            ownerId: downloadOwnerIdRef.current,
            ...downloadControlActionsRef.current,
          });
        }
        runBulkDownloads();
      }
      return;
    }
    if (bulkDownload.status === "preparing") return;

    let prepared = preflightRef.current;
    if (!prepared || prepared.reciterId !== reciterId) {
      prepared = await prepareDownloads();
    }
    if (
      !prepared ||
      prepared.reciterId !== reciterId ||
      !isScreenMountedRef.current
    ) {
      return;
    }

    downloadOwnerRef.current = true;
    if (downloadControlActionsRef.current) {
      setDownloadControls({
        ownerId: downloadOwnerIdRef.current,
        ...downloadControlActionsRef.current,
      });
    }
    setBulkDownload((current) => ({
      ...current,
      status: "preparing",
      total: prepared.total,
      completed: prepared.existingCount,
      transferredBytes: prepared.existingBytes,
      totalBytes: prepared.totalBytes,
    }));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    if (!isScreenMountedRef.current) return;

    let canNotify = false;
    try {
      canNotify = await prepareDownloadNotification();
    } catch (error) {
      console.warn(
        "Unable to enable Quran audio download notifications:",
        error,
      );
    }
    if (!canNotify) {
      showAlert(
        t("Notifications disabled") || "Notifications disabled",
        t("Enable notifications to see Quran audio download progress.") ||
          "Enable notifications to see Quran audio download progress.",
      );
    }
    downloadNotificationTitleRef.current = `Downloading ${selectedVariant?.name || "Quran audio"}`;
    notificationCompletedRef.current = prepared.existingCount;
    notificationTotalRef.current = prepared.total;
    activeDownloadsRef.current.clear();
    downloadBytesRef.current = prepared.existingBytes;
    if (canNotify) {
      updateDownloadNotification({
        title: downloadNotificationTitleRef.current,
        percent: getDownloadNotificationPercent(),
        completed: prepared.existingCount,
        total: prepared.total,
        downloadedBytes: prepared.existingBytes,
        totalBytes: prepared.totalBytes,
      });
    }

    failedDownloadsRef.current = [];
    activeDownloadsRef.current.clear();
    downloadQueueRef.current = prepared.tasks;
    downloadBytesRef.current = prepared.existingBytes;
    sessionBytesRef.current = 0;
    speedSamplesRef.current = [];
    setBulkDownload({
      reciterId,
      status: prepared.tasks.length ? "downloading" : "complete",
      total: prepared.total,
      completed: prepared.existingCount,
      failed: 0,
      transferredBytes: prepared.existingBytes,
      totalBytes: prepared.totalBytes,
      speed: 0,
    });
    if (prepared.tasks.length) {
      await runBulkDownloads();
    } else {
      await updateDownloadNotification({
        title: downloadNotificationTitleRef.current,
        percent: 100,
        completed: prepared.total,
        total: prepared.total,
        downloadedBytes: prepared.totalBytes ?? prepared.existingBytes,
        totalBytes: prepared.totalBytes,
        finished: true,
      });
    }
  }, [
    bulkDownload.status,
    getDownloadNotificationPercent,
    prepareDownloads,
    reciterId,
    runBulkDownloads,
    setBulkDownload,
    setDownloadControls,
    selectedVariant?.name,
    showAlert,
    t,
  ]);

  const pauseBulkDownload = useCallback(() => {
    const controls = useReciterDownloadStore.getState().controls;
    if (controls?.ownerId && controls.ownerId !== downloadOwnerIdRef.current) {
      controls.pause?.();
      return;
    }
    downloadControlRef.current.paused = true;
    for (const controller of downloadControllersRef.current.values()) {
      controller.abort();
    }
  }, []);

  const cancelBulkDownload = useCallback(() => {
    const controls = useReciterDownloadStore.getState().controls;
    if (controls?.ownerId && controls.ownerId !== downloadOwnerIdRef.current) {
      controls.cancel?.();
      return;
    }
    const control = downloadControlRef.current;
    control.cancelled = true;
    control.paused = false;
    downloadQueueRef.current = [];
    for (const controller of downloadControllersRef.current.values()) {
      controller.abort();
    }
    if (!control.running) {
      updateDownloadNotification({
        title: downloadNotificationTitleRef.current,
        percent: getDownloadNotificationPercent(),
        completed: notificationCompletedRef.current,
        total: notificationTotalRef.current,
        downloadedBytes: downloadBytesRef.current,
        totalBytes: preflightRef.current?.totalBytes,
        cancelled: true,
      });
      setBulkDownload((current) => ({
        ...current,
        status: "idle",
        failed: 0,
        speed: 0,
      }));
      setActiveDownloads([]);
      setDownloadControls(null);
      downloadOwnerRef.current = false;
      control.cancelled = false;
    }
  }, [
    getDownloadNotificationPercent,
    setActiveDownloads,
    setBulkDownload,
    setDownloadControls,
  ]);

  const retryFailedDownloads = useCallback(() => {
    const controls = useReciterDownloadStore.getState().controls;
    if (controls?.ownerId && controls.ownerId !== downloadOwnerIdRef.current) {
      controls.retry?.();
      return;
    }
    downloadOwnerRef.current = true;
    setDownloadControls({
      ownerId: downloadOwnerIdRef.current,
      ...downloadControlActionsRef.current,
    });
    downloadQueueRef.current = failedDownloadsRef.current;
    failedDownloadsRef.current = [];
    setBulkDownload((current) => ({ ...current, failed: 0 }));
    runBulkDownloads();
  }, [runBulkDownloads, setBulkDownload, setDownloadControls]);

  useEffect(() => {
    downloadControlActionsRef.current = {
      pause: pauseBulkDownload,
      resume: runBulkDownloads,
      cancel: cancelBulkDownload,
      retry: retryFailedDownloads,
    };
    if (
      !downloadOwnerRef.current ||
      !["preparing", "downloading", "paused", "error"].includes(
        bulkDownload.status,
      )
    ) {
      return;
    }
    setDownloadControls({
      ownerId: downloadOwnerIdRef.current,
      ...downloadControlActionsRef.current,
    });
  }, [
    bulkDownload.status,
    cancelBulkDownload,
    pauseBulkDownload,
    retryFailedDownloads,
    runBulkDownloads,
    setDownloadControls,
  ]);

  const handleTogglePreview = useCallback(
    async (id) => {
      if (playingId === id) {
        stopAudio();
        return;
      }

      const requestId = ++previewRequestRef.current;
      stopAudio(true);
      setLoadingId(id);
      if (previewTimeoutRef.current) {
        clearTimeout(previewTimeoutRef.current);
      }
      previewTimeoutRef.current = setTimeout(() => {
        if (requestId !== previewRequestRef.current) return;
        showPreviewError(new Error("Preview timed out"));
        stopAudio(true);
      }, 20000);

      try {
        const previewUrl = getAyahAudioUrl(id, 1, 1);
        if (!previewUrl) throw new Error("Invalid reciter preview URL");
        if (!(await ensureAudioReachable(previewUrl, 15000))) {
          throw new Error("Network unavailable");
        }
        if (requestId !== previewRequestRef.current) return;

        const localPreviewUri = await ensurePreviewFile(id, previewUrl);
        if (requestId !== previewRequestRef.current) return;

        const newPlayer = createAudioPlayer({ uri: localPreviewUri });
        playerRef.current = newPlayer;

        const sub = newPlayer.addListener("playbackStatusUpdate", (status) => {
          if (requestId !== previewRequestRef.current) return;
          if (status?.error) {
            showPreviewError(status.error);
            stopAudio(true);
            return;
          }
          if (
            status?.isLoaded ||
            status?.isPlaying ||
            status?.currentTime > 0
          ) {
            setLoadingId((curr) => (curr === id ? null : curr));
            setPlayingId(id);
          }
          if (status?.didJustFinish) {
            stopAudio(true);
          }
        });
        listenerRef.current = sub;

        await newPlayer.play();
        if (requestId === previewRequestRef.current) {
          setLoadingId((curr) => (curr === id ? null : curr));
          setPlayingId(id);
        }
      } catch (err) {
        if (requestId !== previewRequestRef.current) return;
        showPreviewError(err);
        stopAudio(true);
      }
    },
    [playingId, ensurePreviewFile, showPreviewError, stopAudio],
  );

  const handleSelectVariant = useCallback(
    (id) => {
      setReciterId(id);
      if (navigation?.canGoBack()) {
        navigation.goBack();
      }
    },
    [setReciterId, navigation],
  );

  const filteredReciters = useMemo(() => {
    const normalizedSearch = deferredSearch.trim();
    if (!normalizedSearch) return groupedReciters;
    const query = normalizedSearch.toLowerCase();
    return groupedReciters.filter(
      (group) =>
        group.name.toLowerCase().includes(query) ||
        group.variants.some((v) => v.bitrate.toLowerCase().includes(query)),
    );
  }, [deferredSearch, groupedReciters]);

  const renderItem = useCallback(
    ({ item }) => (
      <ReciterCard
        group={item}
        selectedReciterId={reciterId}
        playingId={playingId}
        loadingId={loadingId}
        onSelectVariant={handleSelectVariant}
        onTogglePreview={handleTogglePreview}
        themeColors={themeColors}
        flexDir={flexDir}
        textAlign={textAlign}
        writingDir={writingDir}
      />
    ),
    [
      reciterId,
      playingId,
      loadingId,
      handleSelectVariant,
      handleTogglePreview,
      themeColors,
      flexDir,
      textAlign,
      writingDir,
    ],
  );

  const visibleDownloadEstimate =
    downloadEstimate.reciterId === reciterId
      ? downloadEstimate
      : {
          reciterId: null,
          status: "checking",
          total: TOTAL_AYAH_COUNT,
          remaining: TOTAL_AYAH_COUNT,
          existingBytes: 0,
          totalBytes: getReciterDownloadSize(reciterId),
        };
  const hasCurrentReciterBulkDownload = bulkDownload.reciterId === reciterId;
  const isAnyBulkDownloadActive = [
    "downloading",
    "paused",
    "preparing",
  ].includes(bulkDownload.status);
  const isBulkDownloadActive =
    hasCurrentReciterBulkDownload && isAnyBulkDownloadActive;
  let visibleBulkDownload = hasCurrentReciterBulkDownload
    ? bulkDownload
    : {
        status: "idle",
        total: visibleDownloadEstimate.total || 0,
        completed: visibleDownloadEstimate.existingCount || 0,
        failed: 0,
        transferredBytes: visibleDownloadEstimate.existingBytes || 0,
        totalBytes: visibleDownloadEstimate.totalBytes ?? null,
        speed: 0,
      };
  if (
    ["checking", "scanning", "loadingSizes"].includes(
      visibleDownloadEstimate.status,
    ) &&
    !isBulkDownloadActive
  ) {
    visibleBulkDownload = { ...visibleBulkDownload, status: "idle" };
  } else if (visibleDownloadEstimate.status === "ready") {
    visibleBulkDownload = {
      ...visibleBulkDownload,
      status:
        visibleDownloadEstimate.remaining === 0
          ? isBulkDownloadActive
            ? bulkDownload.status
            : "complete"
          : visibleBulkDownload.status === "complete"
            ? "idle"
            : visibleBulkDownload.status,
      total: visibleDownloadEstimate.total,
      completed: isBulkDownloadActive
        ? visibleBulkDownload.completed
        : visibleDownloadEstimate.existingCount,
      transferredBytes: isBulkDownloadActive
        ? visibleBulkDownload.transferredBytes
        : visibleDownloadEstimate.existingBytes,
      totalBytes:
        visibleDownloadEstimate.totalBytes ?? visibleBulkDownload.totalBytes,
    };
  }
  const visibleActiveDownloads = hasCurrentReciterBulkDownload
    ? activeDownloads
    : [];
  const knownTotalBytes =
    visibleBulkDownload.totalBytes ??
    visibleDownloadEstimate.totalBytes ??
    null;
  const bulkProgressValue =
    knownTotalBytes != null
      ? Math.min(1, visibleBulkDownload.transferredBytes / knownTotalBytes)
      : visibleBulkDownload.total
        ? Math.min(
            1,
            (visibleBulkDownload.completed +
              visibleActiveDownloads.reduce(
                (sum, item) => sum + item.progress,
                0,
              )) /
              visibleBulkDownload.total,
          )
        : 0;
  const bulkProgressPercent = Math.round(bulkProgressValue * 100);
  const displayedDownloadedBytes =
    visibleDownloadEstimate.reciterId !== reciterId
      ? 0
      : visibleDownloadEstimate.status === "scanning"
        ? visibleDownloadEstimate.existingBytes
        : Math.max(
            visibleDownloadEstimate.existingBytes,
            visibleBulkDownload.transferredBytes,
          );
  const remainingDownloadBytes =
    knownTotalBytes == null
      ? null
      : Math.max(0, knownTotalBytes - displayedDownloadedBytes);

  const deleteDownloadedAyahs = useCallback(async () => {
    if (isDeletingAudio || !reciterId) return;
    const currentDownload = useReciterDownloadStore.getState().bulkDownload;
    if (
      ["downloading", "paused", "preparing"].includes(currentDownload.status)
    ) {
      showAlert(
        t("Download in progress") || "Download in progress",
        t("Wait for the current download to finish before deleting audio.") ||
          "Wait for the current download to finish before deleting audio.",
      );
      return;
    }

    setIsDeletingAudio(true);
    try {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (!isScreenMountedRef.current) return;

      const reciterDirectory = new Directory(
        new Directory(Paths.document, "quran-audio"),
        String(reciterId),
      );
      if (reciterDirectory.exists) reciterDirectory.delete();

      preflightRunRef.current += 1;
      preflightAbortRef.current?.abort();
      preflightAbortRef.current = null;
      preflightRef.current = null;
      downloadQueueRef.current = [];
      failedDownloadsRef.current = [];
      downloadedAyahIndexesRef.current.set(reciterId, {
        ayahs: new Map(),
        bytes: 0,
      });
      setDownloadEstimate(
        createDownloadEstimate(reciterId, {
          ayahs: new Map(),
          bytes: 0,
        }),
      );
      setBulkDownload((current) =>
        current.reciterId === reciterId
          ? {
              ...current,
              status: "idle",
              total: TOTAL_AYAH_COUNT,
              completed: 0,
              failed: 0,
              transferredBytes: 0,
              totalBytes: getReciterDownloadSize(reciterId),
              speed: 0,
            }
          : current,
      );

      try {
        const metadataPrefix = `quran_audio_v2_${reciterId}_`;
        const metadataKeys = (await AsyncStorage.getAllKeys()).filter((key) =>
          key.startsWith(metadataPrefix),
        );
        if (metadataKeys.length) {
          await AsyncStorage.multiRemove(metadataKeys);
        }
      } catch (error) {
        console.error("Unable to clear reciter audio metadata:", error);
        showAlert(
          t("Audio deleted") || "Audio deleted",
          t(
            "Downloaded audio was deleted, but some playback metadata could not be cleared.",
          ) ||
            "Downloaded audio was deleted, but some playback metadata could not be cleared.",
        );
        return;
      }

      showToast(t("Downloaded audio deleted") || "Downloaded audio deleted");
    } catch (error) {
      console.error("Unable to delete downloaded reciter audio:", error);
      showAlert(
        t("Error") || "Error",
        t("Unable to delete downloaded audio") ||
          "Unable to delete downloaded audio",
      );
    } finally {
      if (isScreenMountedRef.current) setIsDeletingAudio(false);
    }
  }, [isDeletingAudio, reciterId, setBulkDownload, showAlert, showToast, t]);

  const confirmDeleteDownloadedAyahs = useCallback(() => {
    const downloadedCount = visibleDownloadEstimate.existingCount;
    if (isDeletingAudio || isAnyBulkDownloadActive || downloadedCount <= 0) {
      return;
    }

    showAlert(
      t("Delete downloaded audio?") || "Delete downloaded audio?",
      t(
        "Delete all {{count}} downloaded ayahs for {{reciter}} from this device? This cannot be undone.",
        {
          count: downloadedCount,
          reciter: selectedVariant?.name || t("this reciter"),
        },
      ),
      [
        { text: t("Cancel") || "Cancel", style: "cancel" },
        {
          text: t("delete") || "Delete",
          style: "destructive",
          onPress: deleteDownloadedAyahs,
        },
      ],
    );
  }, [
    deleteDownloadedAyahs,
    isAnyBulkDownloadActive,
    isDeletingAudio,
    selectedVariant?.name,
    showAlert,
    t,
    visibleDownloadEstimate.existingCount,
  ]);

  const isSearching = search.trim().length > 0;
  const hasNoResults = isSearching && filteredReciters.length === 0;

  return (
    <Animated.View
      entering={motionEntering("fadeUp", 0)}
      style={[styles.root, { backgroundColor: themeColors.backgroundColor }]}
    >
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: themeColors.primaryColor,
              borderColor: withAlpha(themeColors.outlineColor, 0.14),
              flexDirection: flexDir,
            },
          ]}
        >
          <Icon
            source="magnify"
            size={20}
            color={withAlpha(themeColors.textColor, 0.45)}
          />
          <TextInput
            style={[
              styles.searchInput,
              {
                color: themeColors.textColor,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
            placeholder={t("Search reciters...")}
            placeholderTextColor={withAlpha(themeColors.textColor, 0.4)}
            value={search}
            onChangeText={setSearch}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="never"
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable
              onPress={() => setSearch("")}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("Clear search") || "Clear search"}
              style={({ pressed }) => [
                styles.clearBtn,
                pressed && { opacity: 0.6 },
              ]}
            >
              <Icon
                source="close-circle"
                size={18}
                color={withAlpha(themeColors.textColor, 0.4)}
              />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={filteredReciters}
        keyExtractor={(item) => item.name}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.listContainer,
          hasNoResults && styles.listContainerEmpty,
        ]}
        ListHeaderComponent={
          <>
            <SelectedReciterCard
              selectedVariant={selectedVariant}
              isPlaying={playingId === selectedVariant?.id}
              isLoading={loadingId === selectedVariant?.id}
              onTogglePreview={handleTogglePreview}
              themeColors={themeColors}
              flexDir={flexDir}
              textAlign={textAlign}
              writingDir={writingDir}
              t={t}
            />

            {/* Download Panel */}
            <View
              style={[
                styles.downloadPanel,
                {
                  backgroundColor: themeColors.primaryColor,
                  borderColor: withAlpha(themeColors.outlineColor, 0.12),
                },
              ]}
            >
              <View
                style={[styles.downloadHeading, { flexDirection: flexDir }]}
              >
                <View
                  style={[
                    styles.downloadIcon,
                    {
                      backgroundColor: withAlpha(
                        themeColors.progressColor,
                        0.12,
                      ),
                    },
                  ]}
                >
                  <Icon
                    source="download-multiple"
                    size={20}
                    color={themeColors.progressColor}
                  />
                </View>
                <View style={styles.downloadHeadingText}>
                  <Text
                    style={[
                      styles.downloadTitle,
                      {
                        color: themeColors.textColor,
                        textAlign,
                        writingDirection: writingDir,
                      },
                    ]}
                  >
                    {t("Download all audio") || "Download all audio"}
                  </Text>
                  <Text
                    style={[
                      styles.downloadSubtitle,
                      {
                        color: withAlpha(themeColors.textColor, 0.6),
                        textAlign,
                        writingDirection: writingDir,
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {selectedVariant?.name} · {selectedVariant?.bitrate}
                  </Text>
                </View>
              </View>

              <View style={styles.downloadSizeSummary}>
                <View
                  style={[styles.downloadSizeRow, { flexDirection: flexDir }]}
                >
                  <Text
                    style={[
                      styles.downloadSizeLabel,
                      {
                        color: withAlpha(themeColors.textColor, 0.65),
                        textAlign,
                      },
                    ]}
                  >
                    {t("Total size") || "Total size"}
                  </Text>
                  <Text
                    style={[
                      styles.downloadSizeValue,
                      { color: themeColors.textColor },
                    ]}
                  >
                    {knownTotalBytes == null
                      ? ["idle", "ready"].includes(
                          visibleDownloadEstimate.status,
                        )
                        ? t("Download size unavailable") ||
                          "Download size unavailable"
                        : "..."
                      : formatDownloadBytes(knownTotalBytes)}
                  </Text>
                </View>
                {!["idle", "checking"].includes(
                  visibleDownloadEstimate.status,
                ) && (
                  <>
                    <View
                      style={[
                        styles.downloadSizeRow,
                        { flexDirection: flexDir },
                      ]}
                    >
                      <Text
                        style={[
                          styles.downloadSizeLabel,
                          {
                            color: withAlpha(themeColors.textColor, 0.65),
                            textAlign,
                          },
                        ]}
                      >
                        {t("Downloaded") || "Downloaded"}
                      </Text>
                      <Text
                        style={[
                          styles.downloadSizeValue,
                          { color: themeColors.textColor },
                        ]}
                      >
                        {formatDownloadBytes(displayedDownloadedBytes)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.downloadSizeRow,
                        { flexDirection: flexDir },
                      ]}
                    >
                      <Text
                        style={[
                          styles.downloadSizeLabel,
                          {
                            color: withAlpha(themeColors.textColor, 0.65),
                            textAlign,
                          },
                        ]}
                      >
                        {t("Remaining to download") || "Remaining to download"}
                      </Text>
                      <Text
                        style={[
                          styles.downloadSizeValue,
                          { color: themeColors.textColor },
                        ]}
                      >
                        {remainingDownloadBytes == null
                          ? t("Download size unavailable") ||
                            "Download size unavailable"
                          : formatDownloadBytes(remainingDownloadBytes)}
                      </Text>
                    </View>
                  </>
                )}
                <View
                  style={[
                    styles.downloadEstimateRow,
                    { flexDirection: flexDir },
                  ]}
                >
                  {visibleDownloadEstimate.status === "checking" ||
                  visibleDownloadEstimate.status === "scanning" ||
                  visibleDownloadEstimate.status === "loadingSizes" ? (
                    <ActivityIndicator
                      size="small"
                      color={themeColors.progressColor}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.downloadEstimateText,
                      {
                        color: withAlpha(themeColors.textColor, 0.68),
                        textAlign,
                      },
                    ]}
                  >
                    {visibleDownloadEstimate.status === "checking"
                      ? t("Checking downloaded audio") ||
                        "Checking downloaded audio"
                      : visibleDownloadEstimate.status === "scanning"
                        ? t("Preparing audio list") || "Preparing audio list"
                        : visibleDownloadEstimate.status === "loadingSizes"
                          ? t("Loading exact audio sizes") ||
                            "Loading exact audio sizes"
                          : visibleDownloadEstimate.status === "error"
                            ? t("Unable to prepare downloads") ||
                              "Unable to prepare downloads"
                            : visibleDownloadEstimate.status === "idle"
                              ? t("Tap download to check existing audio") ||
                                "Tap download to check existing audio"
                              : `${visibleDownloadEstimate.remaining} ${t("ayahs") || "ayahs"} ${t("remaining") || "remaining"}`}
                  </Text>
                  {visibleDownloadEstimate.status === "error" && (
                    <Pressable
                      onPress={() => startBulkDownload()}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.downloadEstimateText,
                          { color: themeColors.progressColor },
                        ]}
                      >
                        {t("Retry") || "Retry"}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {visibleBulkDownload.status !== "idle" &&
                visibleBulkDownload.status !== "preparing" && (
                  <View style={styles.downloadProgressArea}>
                    <View
                      style={[styles.downloadStats, { flexDirection: flexDir }]}
                    >
                      <Text
                        style={[
                          styles.downloadStatText,
                          { color: themeColors.textColor, textAlign },
                        ]}
                      >
                        {knownTotalBytes != null
                          ? `${formatDownloadBytes(visibleBulkDownload.transferredBytes)} / ${formatDownloadBytes(knownTotalBytes)}`
                          : `${visibleBulkDownload.completed} / ${visibleBulkDownload.total} ${t("ayahs") || "ayahs"} · ${bulkProgressPercent}%`}
                      </Text>
                      <Text
                        style={[
                          styles.downloadStatText,
                          { color: withAlpha(themeColors.textColor, 0.6) },
                        ]}
                      >
                        {knownTotalBytes != null
                          ? `${bulkProgressPercent}% · ${formatDownloadSpeed(visibleBulkDownload.speed)}`
                          : `${formatDownloadSpeed(visibleBulkDownload.speed)}`}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.downloadTrack,
                        {
                          backgroundColor: withAlpha(
                            themeColors.progressColor,
                            0.14,
                          ),
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.downloadFill,
                          {
                            width: `${bulkProgressPercent}%`,
                            backgroundColor: themeColors.progressColor,
                          },
                        ]}
                      />
                    </View>

                    {visibleBulkDownload.failed > 0 && (
                      <Text
                        style={[
                          styles.downloadBytes,
                          {
                            color: withAlpha(themeColors.textColor, 0.58),
                            textAlign,
                          },
                        ]}
                      >
                        {visibleBulkDownload.failed} {t("failed") || "failed"}
                      </Text>
                    )}

                    {visibleActiveDownloads
                      .slice(0, BULK_DOWNLOAD_CONCURRENCY)
                      .map((item) => (
                        <View
                          key={`${item.surah}:${item.ayah}`}
                          style={[
                            styles.activeDownloadRow,
                            { flexDirection: flexDir },
                          ]}
                        >
                          <Text
                            style={[
                              styles.activeDownloadLabel,
                              { color: themeColors.textColor, textAlign },
                            ]}
                            numberOfLines={1}
                          >
                            {t("Surah") || "Surah"} {item.surah} ·{" "}
                            {t("Ayah") || "Ayah"} {item.ayah}
                          </Text>
                          <Text
                            style={[
                              styles.activeDownloadPercent,
                              { color: themeColors.progressColor },
                            ]}
                          >
                            {Math.round(item.progress * 100)}%
                          </Text>
                        </View>
                      ))}
                  </View>
                )}

              <View
                style={[styles.downloadActions, { flexDirection: flexDir }]}
              >
                {visibleBulkDownload.status === "downloading" ? (
                  <>
                    <Pressable
                      onPress={pauseBulkDownload}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.downloadAction,
                        { backgroundColor: themeColors.progressColor },
                        pressed && styles.pressedOpacity,
                      ]}
                    >
                      <Icon source="pause" size={17} color="#FFF" />
                      <Text style={styles.downloadActionText}>
                        {t("Pause") || "Pause"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={cancelBulkDownload}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.downloadActionSecondary,
                        {
                          borderColor: withAlpha(themeColors.textColor, 0.18),
                        },
                        pressed && styles.pressedOpacity,
                      ]}
                    >
                      <Icon
                        source="close"
                        size={17}
                        color={themeColors.textColor}
                      />
                      <Text
                        style={[
                          styles.downloadActionSecondaryText,
                          { color: themeColors.textColor },
                        ]}
                      >
                        {t("Cancel") || "Cancel"}
                      </Text>
                    </Pressable>
                  </>
                ) : visibleBulkDownload.status === "preparing" ? (
                  <View
                    style={[
                      styles.downloadComplete,
                      { flexDirection: flexDir },
                    ]}
                  >
                    <ActivityIndicator color={themeColors.progressColor} />
                    <Text
                      style={[
                        styles.downloadCompleteText,
                        { color: themeColors.progressColor },
                      ]}
                    >
                      {t("Preparing downloads") || "Preparing downloads"}
                    </Text>
                  </View>
                ) : visibleBulkDownload.status === "paused" ? (
                  <>
                    <Pressable
                      onPress={startBulkDownload}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.downloadAction,
                        { backgroundColor: themeColors.progressColor },
                        pressed && styles.pressedOpacity,
                      ]}
                    >
                      <Icon source="play" size={17} color="#FFF" />
                      <Text style={styles.downloadActionText}>
                        {t("Resume") || "Resume"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={cancelBulkDownload}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.downloadActionSecondary,
                        {
                          borderColor: withAlpha(themeColors.textColor, 0.18),
                        },
                        pressed && styles.pressedOpacity,
                      ]}
                    >
                      <Icon
                        source="close"
                        size={17}
                        color={themeColors.textColor}
                      />
                      <Text
                        style={[
                          styles.downloadActionSecondaryText,
                          { color: themeColors.textColor },
                        ]}
                      >
                        {t("Cancel") || "Cancel"}
                      </Text>
                    </Pressable>
                  </>
                ) : visibleBulkDownload.status === "error" ? (
                  <Pressable
                    onPress={retryFailedDownloads}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.downloadAction,
                      styles.downloadActionWide,
                      { backgroundColor: themeColors.progressColor },
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Icon source="reload" size={17} color="#FFF" />
                    <Text style={styles.downloadActionText}>
                      {t("Retry failed") || "Retry failed"}
                    </Text>
                  </Pressable>
                ) : visibleBulkDownload.status === "complete" ? (
                  <View
                    style={[
                      styles.downloadComplete,
                      { flexDirection: flexDir },
                    ]}
                  >
                    <Icon
                      source="check-circle"
                      size={20}
                      color={themeColors.progressColor}
                    />
                    <Text
                      style={[
                        styles.downloadCompleteText,
                        { color: themeColors.progressColor },
                      ]}
                    >
                      {t("All ayahs downloaded") || "All ayahs downloaded"}
                    </Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={startBulkDownload}
                    disabled={
                      visibleDownloadEstimate.status === "scanning" ||
                      visibleDownloadEstimate.status === "loadingSizes" ||
                      visibleBulkDownload.status === "preparing"
                    }
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.downloadAction,
                      styles.downloadActionWide,
                      { backgroundColor: themeColors.progressColor },
                      (visibleDownloadEstimate.status === "scanning" ||
                        visibleDownloadEstimate.status === "loadingSizes" ||
                        visibleBulkDownload.status === "preparing") &&
                        styles.downloadActionDisabled,
                      pressed && styles.pressedOpacity,
                    ]}
                  >
                    <Icon source="download" size={18} color="#FFF" />
                    <Text style={styles.downloadActionText}>
                      {t("Download all surahs") || "Download all surahs"}
                    </Text>
                  </Pressable>
                )}
                {visibleDownloadEstimate.status === "ready" &&
                  visibleDownloadEstimate.existingCount > 0 &&
                  !isAnyBulkDownloadActive && (
                    <Pressable
                      onPress={confirmDeleteDownloadedAyahs}
                      disabled={isDeletingAudio}
                      accessibilityRole="button"
                      accessibilityLabel={
                        t("Delete downloaded audio") ||
                        "Delete downloaded audio"
                      }
                      style={({ pressed }) => [
                        styles.downloadActionSecondary,
                        {
                          borderColor: withAlpha(themeColors.dangerColor, 0.5),
                        },
                        pressed && !isDeletingAudio && styles.pressedOpacity,
                      ]}
                    >
                      {isDeletingAudio ? (
                        <ActivityIndicator
                          size="small"
                          color={themeColors.dangerColor}
                        />
                      ) : (
                        <Icon
                          source="delete-outline"
                          size={17}
                          color={themeColors.dangerColor}
                        />
                      )}
                      <Text
                        style={[
                          styles.downloadActionSecondaryText,
                          styles.downloadDeleteLabel,
                          { color: themeColors.dangerColor },
                        ]}
                      >
                        {t("Delete downloaded") || "Delete downloaded"}
                      </Text>
                    </Pressable>
                  )}
              </View>
            </View>
          </>
        }
        ListEmptyComponent={
          hasNoResults ? (
            <EmptySearchState
              themeColors={themeColors}
              textAlign={textAlign}
              writingDir={writingDir}
              t={t}
            />
          ) : null
        }
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS !== "web"}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    </Animated.View>
  );
};

export default ReciterSelectScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },

  // Search
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBar: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    alignItems: "center",
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    height: "100%",
    paddingVertical: 0,
  },
  clearBtn: {
    justifyContent: "center",
    alignItems: "center",
    padding: 2,
  },

  // List
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 36,
    paddingTop: 4,
  },
  listContainerEmpty: {
    flexGrow: 1,
  },

  // Empty state
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },

  // Download panel
  downloadPanel: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  downloadHeading: {
    alignItems: "center",
    gap: 12,
  },
  downloadIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  downloadHeadingText: {
    flex: 1,
  },
  downloadTitle: {
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  downloadSubtitle: {
    fontSize: 12.5,
    marginTop: 3,
  },
  downloadSizeSummary: {
    marginTop: 14,
    gap: 8,
  },
  downloadSizeRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  downloadSizeLabel: {
    flex: 1,
    fontSize: 12,
  },
  downloadSizeValue: {
    flexShrink: 1,
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "right",
  },
  downloadEstimateRow: {
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  downloadEstimateText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  downloadActionDisabled: {
    opacity: 0.45,
  },
  downloadProgressArea: {
    marginTop: 16,
    gap: 8,
  },
  downloadStats: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  downloadStatText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  downloadTrack: {
    height: 8,
    borderRadius: 5,
    overflow: "hidden",
  },
  downloadFill: {
    height: "100%",
    borderRadius: 5,
  },
  downloadBytes: {
    fontSize: 11.5,
  },
  activeDownloadRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 2,
  },
  activeDownloadLabel: {
    flex: 1,
    fontSize: 11.5,
  },
  activeDownloadPercent: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  downloadActions: {
    alignItems: "center",
    gap: 10,
    marginTop: 14,
    flexWrap: "wrap",
  },
  downloadAction: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  downloadActionWide: {
    flex: 1,
  },
  downloadActionText: {
    color: "#FFF",
    fontSize: 13.5,
    fontWeight: "700",
  },
  downloadActionSecondary: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
  },
  downloadActionSecondaryText: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  downloadDeleteLabel: {
    fontSize: 11.5,
  },
  downloadComplete: {
    alignItems: "center",
    gap: 8,
    minHeight: 42,
  },
  downloadCompleteText: {
    fontSize: 14,
    fontWeight: "700",
  },

  // Selected header
  headerCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    marginTop: 6,
  },
  headerTopRow: {
    marginBottom: 10,
    alignItems: "center",
  },
  activePill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 6,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFF",
  },
  activePillText: {
    color: "#FFF",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  headerContent: {
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerReciterName: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  headerPreviewBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },

  // Reciter card
  card: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 1.5,
      },
    }),
  },
  cardContent: {
    alignItems: "center",
    gap: 12,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  textDetails: {
    flex: 1,
  },
  reciterName: {
    fontSize: 15.5,
    letterSpacing: -0.2,
  },
  badgeRow: {
    gap: 6,
    alignItems: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 7,
    gap: 4,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  qualityChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1,
  },
  qualityChipText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  previewBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  // Shared press feedback
  pressedScale: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  pressedOpacity: {
    opacity: 0.82,
  },
});
