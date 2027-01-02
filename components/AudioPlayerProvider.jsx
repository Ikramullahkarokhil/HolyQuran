import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getArabicVersesForSurah } from "./quranData";
import { useSurahAudioRegistry } from "./QuranVerseItem";
import { setAudioModeAsync } from "expo-audio";

export const LAST_PLAYED_AUDIO_KEY = "quran_audio_last_played";

const AudioPlayerContext = createContext(null);

export const AudioPlayerProvider = ({ children }) => {
  const [routeSurahId, setRouteSurahId] = useState(0);
  const [sessionSurahId, setSessionSurahId] = useState(0);
  const [ayahList, setAyahList] = useState([]);
  const [isVisible, setIsVisible] = useState(true);

  const activeSessionSurahId = sessionSurahId || routeSurahId;
  const playbackSequenceRef = useRef(null);
  const runAudioActionRef = useRef(null);
  const pendingAudioActionRef = useRef(null);
  const advancePlaybackSequence = useCallback(
    (currentSurahId, currentAyah, playCurrentSurahVerse) => {
      const sequence = playbackSequenceRef.current;
      if (!sequence) return null;

      const currentIndex = sequence.findIndex(
        (verse) =>
          verse.surah === currentSurahId && verse.ayah === currentAyah,
      );
      if (currentIndex < 0) return null;

      const nextVerse = sequence[currentIndex + 1];
      if (!nextVerse) return false;
      if (nextVerse.surah === currentSurahId) {
        return playCurrentSurahVerse?.(nextVerse.ayah, {
          fromAutoAdvance: true,
        }) ?? false;
      }

      return (
        runAudioActionRef.current?.(
          nextVerse.surah,
          "playVerse",
          nextVerse.ayah,
          { fromAutoAdvance: true },
        ) ?? false
      );
    },
    [],
  );
  const registry = useSurahAudioRegistry(
    activeSessionSurahId,
    ayahList,
    undefined,
    advancePlaybackSequence,
  );
  const registryRef = useRef(registry);
  const activeSessionSurahIdRef = useRef(activeSessionSurahId);
  const dispatchAudioAction = useCallback(
    (actionName, args, resolve) => {
      const action = registryRef.current?.[actionName];
      if (typeof action !== "function") {
        const error = new Error(
          `Quran audio action is unavailable: ${actionName}`,
        );
        console.error(error);
        resolve(false);
        return;
      }

      try {
        Promise.resolve(action(...args))
          .then(resolve)
          .catch((error) => {
            console.error("Failed to run Quran audio action:", error);
            resolve(false);
          });
      } catch (error) {
        console.error("Failed to run Quran audio action:", error);
        resolve(false);
      }
    },
    [],
  );
  const setPlaybackSequence = useCallback((sequence) => {
    playbackSequenceRef.current =
      Array.isArray(sequence) && sequence.length > 0 ? sequence : null;
  }, []);

  useLayoutEffect(() => {
    registryRef.current = registry;
    activeSessionSurahIdRef.current = activeSessionSurahId;

    const pendingAction = pendingAudioActionRef.current;
    if (pendingAction?.surahId === activeSessionSurahId) {
      pendingAudioActionRef.current = null;
      dispatchAudioAction(
        pendingAction.actionName,
        pendingAction.args,
        pendingAction.resolve,
      );
    }
  }, [activeSessionSurahId, dispatchAudioAction, registry]);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      shouldRouteThroughEarpiece: false,
      interruptionMode: "doNotMix",
    }).catch(() => {});
  }, []);

  const updateAyahListForSurah = useCallback((surahId) => {
    const nextAyahList = getArabicVersesForSurah(surahId).map(
      (verse) => verse.ayah,
    );
    setAyahList((current) => {
      if (
        current.length === nextAyahList.length &&
        current[0] === nextAyahList[0]
      ) {
        return current;
      }
      return nextAyahList;
    });
  }, []);

  const registerSurah = useCallback(
    (nextSurahId) => {
      const id = Number(nextSurahId);
      if (!Number.isFinite(id) || id < 1 || id > 114) return;

      setRouteSurahId(id);
      const shouldKeepSession =
        !!registry.playingSurahId && registry.playingSurahId !== id;
      if (shouldKeepSession) return;

      setSessionSurahId(id);
      updateAyahListForSurah(id);
    },
    [registry.playingSurahId, updateAyahListForSurah],
  );

  const runAudioActionForSurah = useCallback(
    (targetSurahId, actionName, ...args) => {
      const id = Number(targetSurahId);
      if (!Number.isInteger(id) || id < 1 || id > 114) {
        return Promise.resolve(false);
      }

      return new Promise((resolve) => {
        setRouteSurahId(id);
        setSessionSurahId(id);
        updateAyahListForSurah(id);
        if (actionName === "playVerse") setIsVisible(true);

        if (activeSessionSurahIdRef.current === id) {
          dispatchAudioAction(actionName, args, resolve);
          return;
        }

        pendingAudioActionRef.current?.resolve(false);
        pendingAudioActionRef.current = {
          surahId: id,
          actionName,
          args,
          resolve,
        };
      });
    },
    [dispatchAudioAction, updateAyahListForSurah],
  );
  useLayoutEffect(() => {
    runAudioActionRef.current = runAudioActionForSurah;
  }, [runAudioActionForSurah]);

  const downloadVerseForSurah = useCallback(
    (targetSurahId, ayah) =>
      runAudioActionForSurah(targetSurahId, "downloadVerse", ayah),
    [runAudioActionForSurah],
  );
  const downloadAudioFileForSurah = useCallback(
    (targetSurahId, ayah, callbacks) => {
      const download = registryRef.current?.downloadAudioFileForSurah;
      if (typeof download !== "function") {
        const error = new Error("Quran audio file downloader is unavailable");
        console.error(error);
        return Promise.resolve(false);
      }
      return download(targetSurahId, ayah, callbacks);
    },
    [],
  );
  const playVerseForSurah = useCallback(
    (targetSurahId, ayah, options) =>
      runAudioActionForSurah(targetSurahId, "playVerse", ayah, options),
    [runAudioActionForSurah],
  );

  const showPlayer = useCallback(() => setIsVisible(true), []);
  const hidePlayer = useCallback(() => {
    registry.refreshLockScreenControls?.();
    setIsVisible(false);
  }, [registry]);

  const playVerse = useCallback(
    async (ayah, opts = {}) => {
      const targetAyah = Number(ayah);
      if (!Number.isFinite(targetAyah) || targetAyah <= 0) return;

      const targetSurahId = Number(routeSurahId || sessionSurahId || 0);
      if (targetSurahId <= 0) return;

      setSessionSurahId(targetSurahId);
      updateAyahListForSurah(targetSurahId);
      setIsVisible(true);

      setTimeout(() => {
        registryRef.current
          ?.playVerse(targetAyah, opts)
          .catch((error) =>
            console.error("Unexpected Quran audio playback error:", error),
          );
      }, 0);
    },
    [routeSurahId, sessionSurahId, updateAyahListForSurah],
  );

  const activeAyah =
    registry.expandedId ??
    registry.playingId ??
    registry.lastActiveAyah ??
    null;
  const playbackSurahId =
    registry.playingSurahId ?? registry.lastActiveSurahId ?? routeSurahId;

  const value = useMemo(
    () => ({
      ...registry,
      surahId: routeSurahId,
      registeredSurahId: activeSessionSurahId,
      playbackSurahId,
      activeAyah,
      activeSurahId: playbackSurahId,
      setPlaybackSequence,
      isVisible,
      registerSurah,
      downloadVerseForSurah,
      downloadAudioFileForSurah,
      playVerseForSurah,
      showPlayer,
      hidePlayer,
      playVerse,
    }),
    [
      activeSessionSurahId,
      activeAyah,
      downloadVerseForSurah,
      downloadAudioFileForSurah,
      hidePlayer,
      isVisible,
      playVerseForSurah,
      playVerse,
      playbackSurahId,
      registerSurah,
      registry,
      setPlaybackSequence,
      showPlayer,
      routeSurahId,
    ],
  );

  return (
    <AudioPlayerContext.Provider value={value}>
      {children}
    </AudioPlayerContext.Provider>
  );
};

export const useAudioPlayer = () => {
  const context = useContext(AudioPlayerContext);
  if (!context)
    throw new Error("useAudioPlayer must be used inside AudioPlayerProvider");
  return context;
};
