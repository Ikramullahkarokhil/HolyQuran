import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { Directory, File, FileMode, Paths } from "expo-file-system";
import { sha256 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import {
  AYAH_COUNT,
  RECITERS,
  getAyahCountForSurah,
  getAyahFileName,
  pad3,
} from "./reciters";
import { i18n, saveLanguagePreference } from "./i18n";
import {
  useAppLanguageStore,
  useHadithTranslationStore,
  useInfoBookLanguageStore,
  useQuranTranslationStore,
} from "./store/store";
import useKhatamStore from "./store/useKhatamStore";
import useQuranProgressStore from "./store/useQuranProgressStore";
import useReadingPreferencesStore from "./store/useReadingPreferencesStore";
import { useReciterStore } from "./store/useReciterStore";
import useThemeStore from "./store/useThemeStore";
import useToolsStore from "./store/useToolsStore";

const APP_NAME = "Zad-al-Huda";
const BACKUP_VERSION = 2;
const AUDIO_CHUNK_BYTES = 1024 * 1024;
const AUDIO_READ_BATCH_COUNT = 8;
const AUDIO_WRITE_BUFFER_BYTES = 4 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 32 * 1024 * 1024;
const MAX_FINAL_RECORD_BYTES = 4096;
const MAX_AUDIO_FILES = 100_000;
const MAX_AUDIO_FILE_BYTES = 64 * 1024 * 1024;
const MAGIC = utf8ToBytes("ZAHUDABK");
const LANGUAGES = new Set(["arabic", "dari", "english", "pashto"]);
const APP_LANGUAGES = new Set(["da", "en", "pa"]);
const decodeUtf8 = (bytes) => new TextDecoder("utf-8", { fatal: true }).decode(bytes);

const PREFERENCE_KEYS = [
  "quran-reading-preferences",
  "reciter-storage",
  "quran-learning-tools",
  "theme_mode",
  "theme_preference",
  "app_language_preference",
  "language_preference",
  "quran_language_preference",
  "hadith_language_preference",
  "info_book_language_preference",
  "surah_details_tajweed_visibility",
  "qibla_prayer_settings",
  "daily_wisdom_notification_time",
  "daily_wisdom_notification_language",
  "daily_wisdom_notification_enabled",
  "home_quran_list_view_mode",
  "holyquran:search-language",
  "hadith_classification_language",
  "ashara_mubashara_translation_language",
  "tazbih_counter",
  "tazbih_max_count",
  "tazbih_sound_mode",
  "tazbih_recite_index",
  "counter",
  "maxCount",
  "soundMode",
  "reciteIndex",
];
const PROGRESS_KEYS = [
  "quran-reading-progress",
  "quran-khatam-plan",
  "quran_audio_last_played",
];
const BOOKMARK_KEYS = ["bookmarks", "hadithBookmarks"];
const PERSISTED_STORES = [
  useReadingPreferencesStore,
  useReciterStore,
  useToolsStore,
  useQuranProgressStore,
  useKhatamStore,
];

export class BackupFileError extends Error {
  constructor(message = "The backup file is invalid or damaged.") {
    super(message);
    this.name = "BackupFileError";
  }
}

export class BackupCancelledError extends Error {
  constructor() {
    super("Backup operation cancelled.");
    this.name = "BackupCancelledError";
  }
}

const throwIfCancelled = (signal) => {
  if (signal?.aborted) throw new BackupCancelledError();
};

const yieldToUI = () => new Promise((resolve) => setTimeout(resolve, 0));

const getAudioRoot = () => new Directory(Paths.document, "quran-audio");

const collectDownloadedAudio = async (onProgress = () => {}, signal) => {
  throwIfCancelled(signal);
  const root = getAudioRoot();
  if (!root.exists) {
    onProgress({ stage: "scan", files: 0, bytes: 0, progress: 1 });
    return [];
  }

  const knownReciters = new Set(RECITERS.map(({ id }) => Number(id)));
  const audioFiles = [];
  let scanned = 0;
  let totalBytes = 0;

  for (const reciterDirectory of root.list()) {
    throwIfCancelled(signal);
    if (!(reciterDirectory instanceof Directory)) continue;
    const reciterId = Number(reciterDirectory.name);
    if (!knownReciters.has(reciterId)) continue;

    for (const surahDirectory of reciterDirectory.list()) {
      throwIfCancelled(signal);
      if (!(surahDirectory instanceof Directory)) continue;
      const surah = Number(surahDirectory.name);
      if (
        !Number.isInteger(surah) ||
        surah < 1 ||
        surah > AYAH_COUNT.length ||
        surahDirectory.name !== pad3(surah)
      ) {
        continue;
      }

      for (const file of surahDirectory.list()) {
        scanned += 1;
        if (scanned % 100 === 0) throwIfCancelled(signal);
        if (!(file instanceof File) || !file.name.endsWith(".mp3")) continue;
        const match = /^(\d{3})(\d{3})\.mp3$/.exec(file.name);
        if (!match) continue;
        const fileSurah = Number(match[1]);
        const ayah = Number(match[2]);
        const size = file.size ?? 0;
        if (
          fileSurah !== surah ||
          file.name !== getAyahFileName(surah, ayah) ||
          ayah < 1 ||
          ayah > getAyahCountForSurah(surah) ||
          size < 512 ||
          size > MAX_AUDIO_FILE_BYTES
        ) {
          continue;
        }
        audioFiles.push({ reciterId, surah, ayah, size });
        totalBytes += size;
        if (audioFiles.length > MAX_AUDIO_FILES) {
          throw new Error("Too many downloaded audio files to back up.");
        }
        if (scanned % 200 === 0) {
          onProgress({
            stage: "scan",
            files: audioFiles.length,
            bytes: totalBytes,
            inspectedFiles: scanned,
          });
          await yieldToUI();
          throwIfCancelled(signal);
        }
      }
    }
  }

  audioFiles.sort(
    (left, right) =>
      left.reciterId - right.reciterId ||
      left.surah - right.surah ||
      left.ayah - right.ayah,
  );
  onProgress({
    stage: "scan",
    files: audioFiles.length,
    bytes: totalBytes,
    inspectedFiles: scanned,
    progress: 1,
  });
  return audioFiles;
};

const getStorageSnapshot = async (keys) => {
  const entries = await AsyncStorage.multiGet(keys);
  return Object.fromEntries(
    entries.filter(([, value]) => value !== null),
  );
};

const readBookmarkList = async (key) => {
  const raw = await AsyncStorage.getItem(key);
  const value = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(value)) {
    throw new Error(`Stored ${key} data is not a list.`);
  }
  return value;
};

const getBackupManifest = async (options, audioFiles, onProgress, signal) => {
  onProgress({ stage: "prepare", progress: 0 });
  throwIfCancelled(signal);
  const manifest = {
    app: APP_NAME,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    categories: { ...options },
    preferences: null,
    bookmarks: null,
    readingProgress: null,
    audioFiles: options.downloadedAudio ? audioFiles : [],
  };

  if (options.preferences) {
    manifest.preferences = await getStorageSnapshot(PREFERENCE_KEYS);
    throwIfCancelled(signal);
  }
  if (options.bookmarks) {
    const [quran, hadith] = await Promise.all(
      BOOKMARK_KEYS.map(readBookmarkList),
    );
    manifest.bookmarks = { quran, hadith };
    throwIfCancelled(signal);
  }
  if (options.readingProgress) {
    manifest.readingProgress = await getStorageSnapshot(PROGRESS_KEYS);
    throwIfCancelled(signal);
  }
  onProgress({ stage: "prepare", progress: 1, files: audioFiles.length });
  return manifest;
};

const writeUint32 = async (handle, value) => {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new Error("Backup record is too large.");
  }
  await handle.writeBytes(
    new Uint8Array([
      (value >>> 24) & 0xff,
      (value >>> 16) & 0xff,
      (value >>> 8) & 0xff,
      value & 0xff,
    ]),
  );
};

const readExact = async (handle, length) => {
  if (!Number.isInteger(length) || length < 0) {
    throw new BackupFileError();
  }
  if (length === 0) return new Uint8Array(0);
  const firstPart = await handle.readBytes(length);
  if (firstPart.length === 0) throw new BackupFileError();
  if (firstPart.length === length) return firstPart;

  const result = new Uint8Array(length);
  result.set(firstPart);
  let offset = firstPart.length;
  while (offset < length) {
    const part = await handle.readBytes(length - offset);
    if (part.length === 0) throw new BackupFileError();
    result.set(part, offset);
    offset += part.length;
  }
  return result;
};

const readUint32 = async (handle) => {
  const bytes = await readExact(handle, 4);
  return (
    bytes[0] * 0x1000000 +
    (bytes[1] << 16) +
    (bytes[2] << 8) +
    bytes[3]
  );
};

const createBufferedWriter = (handle, bufferSize = AUDIO_CHUNK_BYTES) => {
  let buffer = null;
  let bufferedBytes = 0;

  const flush = async () => {
    if (bufferedBytes === 0) return;
    await handle.writeBytes(buffer.subarray(0, bufferedBytes));
    bufferedBytes = 0;
  };

  const write = async (bytes) => {
    let offset = 0;
    while (offset < bytes.length) {
      if (bufferedBytes === 0 && bytes.length - offset >= bufferSize) {
        await handle.writeBytes(bytes.subarray(offset, offset + bufferSize));
        offset += bufferSize;
        continue;
      }

      const length = Math.min(
        bufferSize - bufferedBytes,
        bytes.length - offset,
      );
      buffer ??= new Uint8Array(bufferSize);
      buffer.set(bytes.subarray(offset, offset + length), bufferedBytes);
      bufferedBytes += length;
      offset += length;
      if (bufferedBytes === bufferSize) await flush();
    }
  };

  return { write, flush };
};

export const createBackupFile = async ({ options, onProgress = () => {}, signal }) => {
  throwIfCancelled(signal);
  if (!Object.values(options).some(Boolean)) {
    throw new Error("Choose at least one backup category.");
  }

  const audioFiles = options.downloadedAudio
    ? await collectDownloadedAudio(onProgress, signal)
    : [];
  throwIfCancelled(signal);
  const manifest = await getBackupManifest(
    options,
    audioFiles,
    onProgress,
    signal,
  );
  const manifestBytes = utf8ToBytes(JSON.stringify(manifest));
  if (manifestBytes.length > MAX_MANIFEST_BYTES) {
    throw new Error("Backup data is too large to safely package.");
  }

  const fileName = `zad-al-huda-backup-${new Date()
    .toISOString()
    .replace(/[:.]/g, "-")}.zahbackup`;
  const output = new File(Paths.cache, fileName);
  const totalAudioBytes = audioFiles.reduce((sum, item) => sum + item.size, 0);
  let transferredBytes = 0;
  let outputHandle = null;
  let completed = false;

  try {
    throwIfCancelled(signal);
    output.create({ overwrite: true });
    outputHandle = output.open(FileMode.WriteOnly);
    await outputHandle.writeBytes(MAGIC);
    await outputHandle.writeBytes(new Uint8Array([BACKUP_VERSION]));
    await writeUint32(outputHandle, manifestBytes.length);
    await outputHandle.writeBytes(manifestBytes);
    const audioWriter = createBufferedWriter(
      outputHandle,
      AUDIO_WRITE_BUFFER_BYTES,
    );
    throwIfCancelled(signal);
    onProgress({
      stage: "write",
      files: audioFiles.length,
      completedFiles: 0,
    });
    onProgress({
      stage: "write",
      progress: totalAudioBytes > 0 ? 0 : 1,
      transferredBytes: 0,
      totalBytes: totalAudioBytes,
      files: audioFiles.length,
      completedFiles: 0,
    });
    let lastReportedBytes = 0;
    const reportWriteProgress = (completedFiles, force = false) => {
      if (
        !force &&
        transferredBytes - lastReportedBytes < AUDIO_WRITE_BUFFER_BYTES
      ) {
        return;
      }
      lastReportedBytes = transferredBytes;
      onProgress({
        stage: "write",
        files: audioFiles.length,
        completedFiles,
        transferredBytes,
        totalBytes: totalAudioBytes,
        progress: totalAudioBytes > 0
          ? transferredBytes / totalAudioBytes
          : 1,
      });
    };
    for (let audioFileIndex = 0; audioFileIndex < audioFiles.length;) {
      throwIfCancelled(signal);
      const item = audioFiles[audioFileIndex];
      if (item.size <= AUDIO_CHUNK_BYTES) {
        const batch = [];
        while (
          audioFileIndex < audioFiles.length &&
          batch.length < AUDIO_READ_BATCH_COUNT &&
          audioFiles[audioFileIndex].size <= AUDIO_CHUNK_BYTES
        ) {
          const batchItem = audioFiles[audioFileIndex];
          batch.push({
            index: audioFileIndex,
            item: batchItem,
            file: new File(
              getAudioRoot(),
              String(batchItem.reciterId),
              pad3(batchItem.surah),
              getAyahFileName(batchItem.surah, batchItem.ayah),
            ),
          });
          audioFileIndex += 1;
        }
        const readResults = await Promise.allSettled(
          batch.map(async ({ item: batchAudio, file }) => {
            throwIfCancelled(signal);
            const bytes = await file.bytes();
            if (bytes.length !== batchAudio.size) {
              throw new Error("Downloaded audio changed while the backup was being created.");
            }
            return bytes;
          }),
        );
        const failedRead = readResults.find(
          (result) => result.status === "rejected",
        );
        if (failedRead?.status === "rejected") throw failedRead.reason;
        throwIfCancelled(signal);

        for (let batchIndex = 0; batchIndex < batch.length; batchIndex += 1) {
          throwIfCancelled(signal);
          const bytes = readResults[batchIndex].value;
          const writePromise = audioWriter.write(bytes);
          const checksum = sha256(bytes);
          await writePromise;
          await audioWriter.write(checksum);
          transferredBytes += bytes.length;
          reportWriteProgress(batch[batchIndex].index + 1);
        }
      } else {
        const source = new File(
          getAudioRoot(),
          String(item.reciterId),
          pad3(item.surah),
          getAyahFileName(item.surah, item.ayah),
        );
        const sourceHandle = source.open(FileMode.ReadOnly);
        audioFileIndex += 1;
        try {
          if (sourceHandle.size !== item.size) {
            throw new Error("Downloaded audio changed while the backup was being created.");
          }
          const chunks = Math.ceil(item.size / AUDIO_CHUNK_BYTES);
          const checksum = sha256.create();
          for (let chunkIndex = 0; chunkIndex < chunks; chunkIndex += 1) {
            throwIfCancelled(signal);
            const expectedLength = Math.min(
              AUDIO_CHUNK_BYTES,
              item.size - chunkIndex * AUDIO_CHUNK_BYTES,
            );
            const chunk = await readExact(sourceHandle, expectedLength);
            throwIfCancelled(signal);
            const writePromise = audioWriter.write(chunk);
            checksum.update(chunk);
            await writePromise;
            transferredBytes += chunk.length;
            reportWriteProgress(audioFileIndex);
          }
          await audioWriter.write(checksum.digest());
        } finally {
          sourceHandle.close();
        }
      }
    }

    throwIfCancelled(signal);
    await audioWriter.flush();
    if (audioFiles.length > 0) {
      reportWriteProgress(audioFiles.length, true);
    }
    onProgress({ stage: "finalize", progress: 0 });
    const completionRecord = utf8ToBytes(
      JSON.stringify({
        complete: true,
        files: audioFiles.length,
        bytes: totalAudioBytes,
      }),
    );
    await writeUint32(outputHandle, completionRecord.length);
    await outputHandle.writeBytes(completionRecord);
    throwIfCancelled(signal);
    onProgress({ stage: "finalize", progress: 1 });
    completed = true;
  } finally {
    outputHandle?.close();
    if (!completed && output.exists) {
      try {
        output.delete();
      } catch (error) {
        console.warn("Could not remove incomplete backup file:", error);
      }
    }
  }

  return {
    file: output,
    bytes: output.size ?? 0,
    audioFiles: audioFiles.length,
    audioBytes: totalAudioBytes,
  };
};

const parseManifest = (bytes) => {
  let manifest;
  try {
    manifest = JSON.parse(decodeUtf8(bytes));
  } catch {
    throw new BackupFileError();
  }
  if (
    !manifest ||
    manifest.app !== APP_NAME ||
    manifest.version !== BACKUP_VERSION ||
    !manifest.categories ||
    typeof manifest.categories !== "object"
  ) {
    throw new BackupFileError();
  }

  const categories = manifest.categories;
  for (const name of [
    "preferences",
    "bookmarks",
    "readingProgress",
    "downloadedAudio",
  ]) {
    if (typeof categories[name] !== "boolean") {
      throw new BackupFileError();
    }
  }
  if (!Object.values(categories).some(Boolean)) {
    throw new BackupFileError();
  }
  if (categories.preferences) {
    validateStorageMap(manifest.preferences, new Set(PREFERENCE_KEYS));
  }
  if (categories.readingProgress) {
    validateStorageMap(manifest.readingProgress, new Set(PROGRESS_KEYS));
  }
  if (categories.bookmarks) {
    if (
      !manifest.bookmarks ||
      !Array.isArray(manifest.bookmarks.quran) ||
      !Array.isArray(manifest.bookmarks.hadith)
    ) {
      throw new BackupFileError();
    }
  }
  if (!Array.isArray(manifest.audioFiles) || manifest.audioFiles.length > MAX_AUDIO_FILES) {
    throw new BackupFileError();
  }
  if (!categories.downloadedAudio && manifest.audioFiles.length !== 0) {
    throw new BackupFileError();
  }

  const knownReciters = new Set(RECITERS.map(({ id }) => Number(id)));
  const seen = new Set();
  let totalAudioBytes = 0;
  for (const item of manifest.audioFiles) {
    if (
      !item ||
      !Number.isInteger(item.reciterId) ||
      !knownReciters.has(item.reciterId) ||
      !Number.isInteger(item.surah) ||
      item.surah < 1 ||
      item.surah > AYAH_COUNT.length ||
      !Number.isInteger(item.ayah) ||
      item.ayah < 1 ||
      item.ayah > getAyahCountForSurah(item.surah) ||
      !Number.isInteger(item.size) ||
      item.size < 512 ||
      item.size > MAX_AUDIO_FILE_BYTES
    ) {
      throw new BackupFileError();
    }
    const id = `${item.reciterId}:${item.surah}:${item.ayah}`;
    if (seen.has(id)) throw new BackupFileError();
    seen.add(id);
    totalAudioBytes += item.size;
  }
  if (!categories.downloadedAudio && totalAudioBytes !== 0) {
    throw new BackupFileError();
  }
  return manifest;
};

const validateStorageMap = (value, allowedKeys) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BackupFileError();
  }
  for (const [key, raw] of Object.entries(value)) {
    if (!allowedKeys.has(key) || typeof raw !== "string" || raw.length > 16_000_000) {
      throw new BackupFileError();
    }
    try {
      if (raw.startsWith("{") || raw.startsWith("[")) JSON.parse(raw);
    } catch {
      throw new BackupFileError();
    }
  }
};

const refreshStores = async (storageValues) => {
  const includedKeys = new Set(Object.keys(storageValues));
  const rehydrate = [];
  for (const store of PERSISTED_STORES) {
    const persistKey = store.persist?.getOptions?.().name;
    if (persistKey && includedKeys.has(persistKey)) {
      rehydrate.push(store.persist.rehydrate());
    }
  }
  await Promise.all(rehydrate);

  const language = APP_LANGUAGES.has(storageValues.app_language_preference)
    ? storageValues.app_language_preference
    : storageValues.language_preference;
  if (APP_LANGUAGES.has(language)) {
    await useAppLanguageStore.getState().setLanguage(language);
    await saveLanguagePreference(language);
    await i18n.changeLanguage(language);
  }

  const quranLanguage = storageValues.quran_language_preference;
  if (LANGUAGES.has(quranLanguage)) {
    useQuranTranslationStore.getState().setTranslationLanguage(quranLanguage);
  }
  const hadithLanguage = storageValues.hadith_language_preference;
  if (LANGUAGES.has(hadithLanguage)) {
    useHadithTranslationStore.getState().setTranslationLanguage(hadithLanguage);
  }
  const infoLanguage = storageValues.info_book_language_preference;
  if (LANGUAGES.has(infoLanguage)) {
    await useInfoBookLanguageStore
      .getState()
      .setTranslationLanguage(infoLanguage);
  }

  const themeMode = storageValues.theme_mode;
  if (["dark", "light", "system"].includes(themeMode)) {
    await useThemeStore
      .getState()
      .setThemeMode(themeMode, Appearance.getColorScheme() === "dark");
  }
};

const restoreStorage = async (
  manifest,
  onProgress = () => {},
  signal,
) => {
  const updates = [];
  const valuesToRefresh = {};
  const pushEntries = (entries) => {
    for (const [key, value] of Object.entries(entries || {})) {
      updates.push([key, value]);
      valuesToRefresh[key] = value;
    }
  };

  if (manifest.categories.preferences) {
    pushEntries(manifest.preferences);
  }
  if (manifest.categories.bookmarks) {
    const entries = {
      bookmarks: JSON.stringify(manifest.bookmarks.quran),
      hadithBookmarks: JSON.stringify(manifest.bookmarks.hadith),
    };
    pushEntries(entries);
  }
  if (manifest.categories.readingProgress) {
    pushEntries(manifest.readingProgress);
  }
  if (updates.length === 0) return { rollback: async () => {} };

  const rollbackKeys = new Set(updates.map(([key]) => key));
  if (Object.hasOwn(valuesToRefresh, "app_language_preference")) {
    rollbackKeys.add("language_preference");
  }
  if (Object.hasOwn(valuesToRefresh, "theme_mode")) {
    rollbackKeys.add("theme_preference");
  }
  const previous = await AsyncStorage.multiGet([...rollbackKeys]);
  const previousMap = new Map(previous);
  const rollback = async () => {
    const restoreValues = [];
    const removeKeys = [];
    for (const key of rollbackKeys) {
      const value = previousMap.get(key);
      if (value === null || value === undefined) removeKeys.push(key);
      else restoreValues.push([key, value]);
    }
    if (restoreValues.length) await AsyncStorage.multiSet(restoreValues);
    if (removeKeys.length) await AsyncStorage.multiRemove(removeKeys);
    await refreshStores(
      Object.fromEntries(
        [...rollbackKeys].map((key) => [key, previousMap.get(key)]),
      ),
    );
    if (restoreValues.length) await AsyncStorage.multiSet(restoreValues);
    if (removeKeys.length) await AsyncStorage.multiRemove(removeKeys);
  };

  try {
    throwIfCancelled(signal);
    onProgress({ stage: "apply", progress: 0.05, cancellable: true });
    await AsyncStorage.multiSet(updates);
    throwIfCancelled(signal);
    onProgress({ stage: "apply", progress: 0.35, cancellable: true });
    await refreshStores(valuesToRefresh);
    throwIfCancelled(signal);
    onProgress({ stage: "apply", progress: 0.95, cancellable: true });
  } catch (error) {
    await rollback();
    throw error;
  }
  return { rollback };
};

const getStagePaths = (root, item) => {
  const directory = new Directory(
    root,
    String(item.reciterId),
    pad3(item.surah),
  );
  return {
    directory,
    file: new File(
      directory,
      getAyahFileName(item.surah, item.ayah),
    ),
  };
};

const extractAudioFile = async (
  inputHandle,
  stageRoot,
  item,
  index,
  total,
  onProgress,
  completedBytes,
  totalBytes,
  signal,
) => {
  throwIfCancelled(signal);
  const { directory, file } = getStagePaths(stageRoot, item);
  if (!directory.exists) directory.create({ intermediates: true });
  file.create({ overwrite: true });
  const outputHandle = file.open(FileMode.WriteOnly);
  const chunkCount = Math.ceil(item.size / AUDIO_CHUNK_BYTES);
  let written = 0;
  const checksum = sha256.create();

  try {
    for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex += 1) {
      throwIfCancelled(signal);
      const expectedLength = Math.min(
        AUDIO_CHUNK_BYTES,
        item.size - written,
      );
      const chunk = await readExact(inputHandle, expectedLength);
      throwIfCancelled(signal);
      await outputHandle.writeBytes(chunk);
      checksum.update(chunk);
      written += chunk.length;
      onProgress({
        stage: "extract",
        completedFiles: index + 1,
        totalFiles: total,
        transferredBytes: completedBytes + written,
        totalBytes,
        progress: totalBytes > 0
          ? (completedBytes + written) / totalBytes
          : 1,
      });
    }
  } finally {
    outputHandle.close();
  }
  const expectedChecksum = await readExact(inputHandle, 32);
  const actualChecksum = checksum.digest();
  if (
    written !== item.size ||
    (file.size ?? 0) !== item.size ||
    expectedChecksum.some((byte, checksumIndex) => byte !== actualChecksum[checksumIndex])
  ) {
    throw new BackupFileError();
  }
};

const commitAudio = async (stageRoot, audioFiles, onProgress) => {
  const audioRoot = getAudioRoot();
  if (!audioRoot.exists) audioRoot.create({ intermediates: true });
  let restored = 0;
  let skipped = 0;
  const changes = [];
  const rollback = async () => {
    const rollbackErrors = [];
    for (let index = changes.length - 1; index >= 0; index -= 1) {
      const change = changes[index];
      try {
        if (change.previousFile?.exists) {
          if (change.destination.exists) change.destination.delete();
          await change.previousFile.move(change.destination);
        } else if (!change.hadPrevious && change.destination.exists) {
          change.destination.delete();
        }
      } catch (error) {
        rollbackErrors.push(error);
      }
      if ((changes.length - index) % 50 === 0) await yieldToUI();
    }
    if (rollbackErrors.length > 0) {
      console.error("Could not roll back downloaded audio restore:", rollbackErrors);
      throw new Error(
        "Audio restore failed and some downloaded files could not be rolled back.",
      );
    }
  };
  onProgress({
    stage: "install",
    progress: audioFiles.length > 0 ? 0 : 1,
    completedFiles: 0,
    totalFiles: audioFiles.length,
    cancellable: false,
  });

  try {
    for (const item of audioFiles) {
      const { file: stagedFile } = getStagePaths(stageRoot, item);
      const destinationDirectory = new Directory(
        audioRoot,
        String(item.reciterId),
        pad3(item.surah),
      );
      if (!destinationDirectory.exists) {
        destinationDirectory.create({ intermediates: true });
      }
      const destination = new File(
        destinationDirectory,
        getAyahFileName(item.surah, item.ayah),
      );
      if (destination.exists && (destination.size ?? 0) >= 512) {
        skipped += 1;
      } else {
        const hadPrevious = destination.exists;
        const previousDirectory = new Directory(
          stageRoot,
          ".previous",
          String(item.reciterId),
          pad3(item.surah),
        );
        const previousFile = hadPrevious
          ? new File(previousDirectory, getAyahFileName(item.surah, item.ayah))
          : null;
        changes.push({ destination, hadPrevious, previousFile });
        if (hadPrevious) {
          if (!previousDirectory.exists) {
            previousDirectory.create({ intermediates: true });
          }
          await destination.move(previousFile);
        }
        await stagedFile.move(destination);
        restored += 1;
      }
      onProgress({
        stage: "install",
        completedFiles: restored + skipped,
        totalFiles: audioFiles.length,
        progress: audioFiles.length > 0
          ? (restored + skipped) / audioFiles.length
          : 1,
        cancellable: false,
      });
      if ((restored + skipped) % 50 === 0) await yieldToUI();
    }
  } catch (error) {
    try {
      await rollback();
    } catch (rollbackError) {
      console.error("Downloaded audio restore rollback failed:", rollbackError);
      throw rollbackError;
    }
    throw error;
  }
  return { restored, skipped };
};

export const restoreBackupFile = async ({ uri, onProgress = () => {}, signal }) => {
  throwIfCancelled(signal);
  const input = new File(uri);
  if (!input.exists || (input.size ?? 0) < MAGIC.length + 1 + 4 + 4) {
    throw new BackupFileError();
  }
  const inputHandle = input.open(FileMode.ReadOnly);
  let stageRoot = null;
  let storageRestore = null;
  try {
    onProgress({ stage: "read", progress: 0 });
    const magic = await readExact(inputHandle, MAGIC.length);
    throwIfCancelled(signal);
    if (magic.some((byte, index) => byte !== MAGIC[index])) {
      throw new BackupFileError();
    }
    const version = (await readExact(inputHandle, 1))[0];
    throwIfCancelled(signal);
    if (version === 1) {
      throw new BackupFileError(
        "Password-protected backup files from the older format are not supported.",
      );
    }
    if (version !== BACKUP_VERSION) {
      throw new BackupFileError("This backup version is not supported.");
    }
    const manifestLength = await readUint32(inputHandle);
    if (manifestLength < 2 || manifestLength > MAX_MANIFEST_BYTES) {
      throw new BackupFileError();
    }
    const manifestBytes = await readExact(inputHandle, manifestLength);
    onProgress({ stage: "read", progress: 1 });
    throwIfCancelled(signal);
    onProgress({ stage: "verify", progress: 0 });
    let manifest;
    try {
      manifest = parseManifest(manifestBytes);
    } catch {
      throw new BackupFileError();
    }
    throwIfCancelled(signal);
    onProgress({
      stage: "verify",
      progress: 1,
      files: manifest.audioFiles.length,
    });

    const stageName = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    stageRoot = new Directory(Paths.document, `.zadh-restore-${stageName}`);
    stageRoot.create({ intermediates: true });

    const totalAudioBytes = manifest.audioFiles.reduce(
      (sum, item) => sum + item.size,
      0,
    );
    let completedAudioBytes = 0;
    onProgress({
      stage: "extract",
      progress: totalAudioBytes > 0 ? 0 : 1,
      transferredBytes: 0,
      totalBytes: totalAudioBytes,
      completedFiles: 0,
      totalFiles: manifest.audioFiles.length,
    });
    for (let index = 0; index < manifest.audioFiles.length; index += 1) {
      throwIfCancelled(signal);
      const item = manifest.audioFiles[index];
      await extractAudioFile(
        inputHandle,
        stageRoot,
        item,
        index,
        manifest.audioFiles.length,
        onProgress,
        completedAudioBytes,
        totalAudioBytes,
        signal,
      );
      completedAudioBytes += item.size;
      onProgress({
        stage: "extract",
        completedFiles: index + 1,
        totalFiles: manifest.audioFiles.length,
        transferredBytes: completedAudioBytes,
        totalBytes: totalAudioBytes,
        progress: totalAudioBytes > 0
          ? completedAudioBytes / totalAudioBytes
          : 1,
      });
    }

    throwIfCancelled(signal);
    onProgress({ stage: "validate", progress: 0 });
    const finalLength = await readUint32(inputHandle);
    if (finalLength < 2 || finalLength > MAX_FINAL_RECORD_BYTES) {
      throw new BackupFileError();
    }
    const finalBytes = await readExact(inputHandle, finalLength);
    let finalRecord;
    try {
      finalRecord = JSON.parse(decodeUtf8(finalBytes));
    } catch {
      throw new BackupFileError();
    }
    const expectedAudioBytes = manifest.audioFiles.reduce(
      (sum, item) => sum + item.size,
      0,
    );
    if (
      !finalRecord?.complete ||
      finalRecord.files !== manifest.audioFiles.length ||
      finalRecord.bytes !== expectedAudioBytes ||
      inputHandle.offset !== inputHandle.size
    ) {
      throw new BackupFileError();
    }
    throwIfCancelled(signal);
    onProgress({ stage: "validate", progress: 1 });

    onProgress({
      stage: "apply",
      progress: 0,
      cancellable: true,
    });
    storageRestore = await restoreStorage(manifest, onProgress, signal);
    throwIfCancelled(signal);
    onProgress({
      stage: "apply",
      progress: 1,
      cancellable: false,
    });
    const audioResult = await commitAudio(
      stageRoot,
      manifest.audioFiles,
      onProgress,
    );
    onProgress({ stage: "complete", progress: 1, cancellable: false });
    return {
      categories: manifest.categories,
      audioFilesRestored: audioResult.restored,
      audioFilesSkipped: audioResult.skipped,
    };
  } catch (error) {
    if (storageRestore) {
      try {
        await storageRestore.rollback();
      } catch (rollbackError) {
        console.error("Could not roll back backup restore:", rollbackError);
        throw new Error(
          "Restore failed and some app data could not be rolled back.",
        );
      }
    }
    throw error;
  } finally {
    inputHandle.close();
    if (stageRoot?.exists) {
      try {
        stageRoot.delete();
      } catch (error) {
        console.warn("Could not remove temporary restore files:", error);
      }
    }
  }
};
