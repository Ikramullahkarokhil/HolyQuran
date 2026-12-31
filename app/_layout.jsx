import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Stack,
  useGlobalSearchParams,
  useRootNavigationState,
  useRouter,
} from "expo-router";
import { initI18n, i18n } from "../components/i18n";
import { I18nextProvider, useTranslation } from "react-i18next";
import { StatusBar } from "expo-status-bar";
import { View, useColorScheme, Text, StyleSheet } from "react-native";
import * as Notifications from "expo-notifications";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import useThemeStore from "../components/store/useThemeStore";
import { useReciterDownloadStore } from "../components/store/useReciterDownloadStore";
import { darkTheme, lightTheme } from "../components/Theme";
import { PaperProvider } from "react-native-paper";
import {
  useQuranTranslationStore,
  useHadithTranslationStore,
  useAppLanguageStore,
} from "../components/store/store";
import { ActionSheetProvider } from "@expo/react-native-action-sheet";
import * as SplashScreen from "expo-splash-screen";
import { AppAlertProvider } from "../components/AppAlertProvider";
import {
  AudioPlayerProvider,
  useAudioPlayer,
} from "../components/AudioPlayerProvider";
import GlobalAudioPlayer from "../components/GlobalAudioPlayer";
import { getSurahByIndex } from "../components/quranData";
import { useFonts } from "expo-font";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync().catch(() => {
  // ignore – already prevented or not supported
});

const RootLayout = () => {
  const [appIsReady, setAppIsReady] = useState(false);
  const [error, setError] = useState(null);
  const [rootViewLaidOut, setRootViewLaidOut] = useState(false);
  const [fontsLoaded, fontsError] = useFonts({
    "Traditional Arabic Regular": require("../fonts/Traditional Arabic Regular.ttf"),
    "Traditional Naskh Regular": require("../fonts/Traditional Naskh Regular.ttf"),
    "KFGQPC Uthmanic Script HAFS Regular": require("../fonts/KFGQPC Uthmanic Script HAFS Regular.otf"),
  });
  const [pendingNotificationResponse, setPendingNotificationResponse] =
    useState(() => Notifications.getLastNotificationResponse());
  const handledNotificationResponse = useRef(null);

  const colorScheme = useColorScheme();
  const isDarkTheme = useThemeStore((s) => s.isDarkTheme);
  const initializeTheme = useThemeStore((s) => s.initializeTheme);

  const initializeQuranTranslationLanguage = useQuranTranslationStore(
    (s) => s.initializeQuranTranslationLanguage,
  );
  const initializeHadithTranslationLanguage = useHadithTranslationStore(
    (s) => s.initializeHadithTranslationLanguage,
  );
  const initializeAppLanguage = useAppLanguageStore(
    (s) => s.initializeAppLanguage,
  );

  const { bookName } = useGlobalSearchParams();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const theme = isDarkTheme ? darkTheme : lightTheme;

  // ---- One-time initialization ----
  useEffect(() => {
    let cancelled = false;

    async function prepare() {
      try {
        const savedLanguage = await initializeAppLanguage();

        await Promise.all([
          initI18n(savedLanguage),
          initializeTheme(colorScheme === "dark"),
          initializeQuranTranslationLanguage(),
          initializeHadithTranslationLanguage(),
        ]);
      } catch (e) {
        console.error("Initialization error:", e);
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setAppIsReady(true);
      }
    }

    prepare();

    return () => {
      cancelled = true;
    };
    // Intentionally run once on mount.
    // colorScheme is only used as the *initial* value for theme init.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        setPendingNotificationResponse(response);
      },
    );

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const handleDownloadActionUrl = (url) => {
      const action = Linking.parse(url).queryParams?.downloadAction;
      if (action !== "pause" && action !== "resume") return;
      const handler = useReciterDownloadStore.getState().controls?.[action];
      if (typeof handler === "function") handler();
    };
    const subscription = Linking.addEventListener("url", ({ url }) => {
      handleDownloadActionUrl(url);
    });
    Linking.getInitialURL()
      .then((url) => {
        if (url) handleDownloadActionUrl(url);
      })
      .catch((linkError) => {
        console.warn(
          "Unable to read the initial Quran download action URL:",
          linkError,
        );
      });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (
      !appIsReady ||
      error ||
      !rootNavigationState?.key ||
      !pendingNotificationResponse
    ) {
      return;
    }

    const request = pendingNotificationResponse.notification?.request;
    const data = request?.content?.data;
    const responseKey = request?.identifier
      ? `${request.identifier}:${pendingNotificationResponse.actionIdentifier}`
      : null;

    if (responseKey && handledNotificationResponse.current === responseKey) {
      setPendingNotificationResponse(null);
      return;
    }

    if (responseKey) {
      handledNotificationResponse.current = responseKey;
    }

    if (
      pendingNotificationResponse.actionIdentifier === "quran_download_pause" ||
      pendingNotificationResponse.actionIdentifier === "quran_download_resume"
    ) {
      const action =
        pendingNotificationResponse.actionIdentifier === "quran_download_pause"
          ? "pause"
          : "resume";
      const handler = useReciterDownloadStore.getState().controls?.[action];
      if (typeof handler === "function") handler();
    } else if (data?.type === "daily-wisdom") {
      router.push("/IslamicHistory");
    } else if (data?.screen === "ReciterSelect") {
      router.push("/ReciterSelect");
    } else if (data?.screen === "SurahDetails" && data.surahId) {
      router.push({
        pathname: "/SurahDetails",
        params: {
          surahId: String(data.surahId),
          ayahId: data.ayahId ? String(data.ayahId) : undefined,
        },
      });
    } else if (data?.screen === "IslamicHistory") {
      router.push("/IslamicHistory");
    }

    setPendingNotificationResponse(null);
    Notifications.clearLastNotificationResponseAsync().catch((clearError) => {
      console.warn(
        "Failed to clear the handled notification response:",
        clearError,
      );
    });
  }, [
    appIsReady,
    error,
    pendingNotificationResponse,
    rootNavigationState?.key,
    router,
  ]);

  const onLayoutRootView = useCallback(() => {
    setRootViewLaidOut(true);
  }, []);

  useEffect(() => {
    if (
      !rootViewLaidOut ||
      !appIsReady ||
      (!error && (!rootNavigationState?.key || pendingNotificationResponse))
    ) {
      return;
    }

    SplashScreen.hideAsync().catch(() => {
      // The splash screen may already be hidden.
    });
  }, [
    appIsReady,
    error,
    pendingNotificationResponse,
    rootNavigationState?.key,
    rootViewLaidOut,
  ]);

  // Still loading
  if (!appIsReady || (!fontsLoaded && !fontsError)) {
    return null;
  }

  // Init failed
  if (error) {
    const message =
      error instanceof Error ? error.message : "Unknown initialization error";

    return (
      <View
        style={[styles.container, { backgroundColor: theme.colors.background }]}
        onLayout={onLayoutRootView}
      >
        <Text style={[styles.errorText, { color: theme.colors.textColor }]}>
          Error initializing app: {message}
        </Text>
        <Text style={[styles.errorSubText, { color: theme.colors.textColor }]}>
          Please restart the application
        </Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.flex}>
      <View
        style={[styles.flex, { backgroundColor: theme.colors.background }]}
        onLayout={onLayoutRootView}
      >
        <ActionSheetProvider>
          <PaperProvider theme={theme}>
            <I18nextProvider i18n={i18n}>
              <AudioPlayerProvider>
                <AppAlertProvider>
                  <StatusBar style={isDarkTheme ? "light" : "dark"} />
                  <GlobalAudioDock />
                  <AppStack bookName={bookName} />
                </AppAlertProvider>
              </AudioPlayerProvider>
            </I18nextProvider>
          </PaperProvider>
        </ActionSheetProvider>
      </View>
    </GestureHandlerRootView>
  );
};

// ---------------------------------------------------------------------------
// Global floating audio player (only mounts when visible)
// ---------------------------------------------------------------------------
const GlobalAudioDock = React.memo(() => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const isDarkTheme = useThemeStore((s) => s.isDarkTheme);
  const theme = isDarkTheme ? darkTheme : lightTheme;

  const player = useAudioPlayer();
  const {
    activeAyah,
    isVisible,
    surahId,
    activeSurahId,
    playingId,
    downloadingId,
  } = player;
  const playbackSurahId = activeSurahId ?? surahId;
  const surahName = getSurahByIndex(playbackSurahId)?.name;

  const colors = useMemo(
    () => ({
      text: theme.colors.onSurface,
      secondary: theme.colors.onSurfaceVariant || theme.colors.textColor,
      accent: theme.colors.progressColor || theme.colors.primary,
      surface: theme.colors.surface,
      border: theme.colors.outlineVariant || theme.colors.border,
      shadow: "#000",
    }),
    [theme],
  );

  const labels = useMemo(
    () => ({
      ayah: t("Ayah") || "Ayah",
      quranAudio: t("Quran Audio") || "Quran Audio",
    }),
    [t],
  );

  const handleJumpToVerse = useCallback(() => {
    router.push({
      pathname: "/SurahDetails",
      params: {
        surahId: String(playbackSurahId),
        ayahId: String(activeAyah),
      },
    });
  }, [router, playbackSurahId, activeAyah]);

  const handlePause = useCallback(() => {
    player.pauseVerse();
  }, [player]);

  const handleHide = useCallback(() => {
    player.hidePlayer();
  }, [player]);

  if (!activeAyah || !playbackSurahId) {
    return null;
  }

  if (!isVisible) {
    return null;
  }

  return (
    <GlobalAudioPlayer
      activeAyah={activeAyah}
      isPlaying={playingId === activeAyah}
      isDownloading={downloadingId === activeAyah}
      downloadProgress={player.downloadProgressMap.get(activeAyah) || 0}
      positionSec={player.positionSec}
      durationSec={player.durationMap.get(activeAyah) || 0}
      reciter={player.reciter}
      surahName={surahName}
      colors={colors}
      labels={labels}
      onPlay={() => player.playVerse(activeAyah)}
      onPause={handlePause}
      onSeek={player.seekTo}
      onSkip={player.skipBy}
      onClose={handleHide}
      onJumpToVerse={handleJumpToVerse}
      topOffset={insets.top + 8}
    />
  );
});

GlobalAudioDock.displayName = "GlobalAudioDock";

// ---------------------------------------------------------------------------
// Stack navigator (translation-aware)
// ---------------------------------------------------------------------------
const AppStack = React.memo(({ bookName }) => {
  const { t } = useTranslation();
  const isDarkTheme = useThemeStore((s) => s.isDarkTheme);
  const theme = isDarkTheme ? darkTheme : lightTheme;

  const screenOptions = useMemo(
    () => ({
      headerTitleAlign: "center",
      animation: "simple_push",
      animationDuration: 260,
      presentation: "card",
      gestureEnabled: true,
      contentStyle: {
        backgroundColor: theme.colors.background,
      },
      headerStyle: {
        backgroundColor: theme.colors.surface,
      },
      headerTitleStyle: {
        color: theme.colors.onSurface || theme.colors.textColor,
        fontSize: 20,
      },
      headerTintColor: theme.colors.onSurface || theme.colors.textColor,
      headerShown: false,
    }),
    [theme],
  );

  const tabsOptions = useMemo(
    () => ({
      headerShown: true,
      headerTitle: t("holyQuran"),
      headerTitleAlign: "left",
      headerShadowVisible: false,
      headerStyle: { backgroundColor: theme.colors.surface },
      headerTitleStyle: {
        color: theme.colors.onSurface || theme.colors.textColor,
        fontSize: 20,
        fontWeight: "700",
      },
      headerTintColor: theme.colors.onSurface || theme.colors.textColor,
    }),
    [t, theme],
  );

  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="(tabs)" options={tabsOptions} />
      <Stack.Screen
        name="HadithCollections/index"
        options={{ headerTitle: t("Hadith"), headerShown: true }}
      />
      <Stack.Screen
        name="HadithBooks/index"
        options={{ headerTitle: t("Sahih Bukhari Hadiths"), headerShown: true }}
      />
      <Stack.Screen
        name="JawamiAlKalim/index"
        options={{ headerTitle: t("Jawami al-Kalim") }}
      />
      <Stack.Screen name="Hadiths/index" />
      <Stack.Screen
        name="HadithClassification/index"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Bookmarks/index"
        options={{
          headerTitle: t("Bookmarks"),
          headerShadowVisible: false,
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="BackupRestore/index"
        options={{
          headerTitle: t("Backup & Restore"),
          headerShadowVisible: false,
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="Tazbih/index"
        options={{
          headerTitle: "",
          headerTitleStyle: { color: theme.colors.textColor },
          headerShown: true,
        }}
      />
      <Stack.Screen
        name="Khatam/index"
        options={{
          headerTitle: t("Khatam Plan"),
          headerShown: true,
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="DailyListening/index"
        options={{
          headerTitle: t("Daily listening goal"),
          headerShown: true,
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="ReciterSelect/index"
        options={{
          headerTitle: "Reciter Selection",
          headerTitleStyle: { color: theme.colors.textColor },
          headerShown: true,
        }}
      />
      <Stack.Screen name="IslamicHistory/index" />
      <Stack.Screen name="QuranicDuas/index" />
      <Stack.Screen name="Info/index" />
    </Stack>
  );
});

AppStack.displayName = "AppStack";

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    fontSize: 16,
    textAlign: "center",
    marginHorizontal: 20,
  },
  errorSubText: {
    fontSize: 14,
    marginTop: 10,
  },
});

export default RootLayout;
