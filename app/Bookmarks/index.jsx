import { useWindowDimensions, View, Text, Pressable, Share, StyleSheet } from "react-native";
import React from "react";
import { TabView, SceneMap, TabBar } from "react-native-tab-view";
import HadithBookmarks from "./HadithBookmarks";
import QuranBookmark from "./QuranBookmarks";
import { useTheme, Icon } from "react-native-paper";
import { useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import { useAppAlert } from "../../components/AppAlertProvider";
import Animated from "react-native-reanimated";
import { motionEntering } from "../../components/AnimationEngine";

const renderScene = SceneMap({
  quran: QuranBookmark,
  hadith: HadithBookmarks,
});

const getRoutes = (t) => [
  { key: "quran", title: t("Quran") },
  { key: "hadith", title: t("Hadith") },
];

const BookmarksTabs = () => {
  const layout = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const theme = useTheme();
  const { t } = useTranslation();
  const { showAlert, showToast } = useAppAlert();

  const exportBackup = async () => {
    try {
      const [quranRaw, hadithRaw] = await Promise.all([
        AsyncStorage.getItem("bookmarks"),
        AsyncStorage.getItem("hadithBookmarks"),
      ]);
      const backup = {
        app: "Zad-al-Huda",
        version: 1,
        exportedAt: new Date().toISOString(),
        quran: JSON.parse(quranRaw || "[]"),
        hadith: JSON.parse(hadithRaw || "[]"),
      };
      const content = JSON.stringify(backup, null, 2);
      await Clipboard.setStringAsync(content);
      await Share.share({
        title: t("Bookmarks backup"),
        message: content,
      });
    } catch (_error) {
      showAlert(t("Error"), t("Failed to export bookmarks"));
    }
  };

  const restoreBackup = async () => {
    try {
      const content = await Clipboard.getStringAsync();
      if (!content) {
        showAlert(t("Restore bookmarks"), t("Copy a backup first"));
        return;
      }
      const backup = JSON.parse(content);
      if (backup.app !== "Zad-al-Huda") {
        throw new Error("Invalid backup");
      }
      showAlert(t("Restore bookmarks"), t("Replace existing bookmarks?"), [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("Restore"),
          onPress: async () => {
            await Promise.all([
              AsyncStorage.setItem(
                "bookmarks",
                JSON.stringify(Array.isArray(backup.quran) ? backup.quran : []),
              ),
              AsyncStorage.setItem(
                "hadithBookmarks",
                JSON.stringify(
                  Array.isArray(backup.hadith) ? backup.hadith : [],
                ),
              ),
            ]);
            showToast(t("Bookmarks restored"));
          },
        },
      ]);
    } catch (_error) {
      showAlert(t("Restore bookmarks"), t("The copied backup is invalid"));
    }
  };

  const renderTabBar = (props) => (
    <TabBar
      {...props}
      indicatorStyle={{ backgroundColor: theme.colors.progressColor }}
      style={{ backgroundColor: theme.colors.surface }}
      inactiveColor={theme.colors.inactiveColor}
      activeColor={theme.colors.progressColor}
    />
  );

  return (
    <Animated.View
      entering={motionEntering("fadeUp", 0)}
      style={styles.container}
    >
      <View
        style={[
          styles.backupBar,
          { backgroundColor: theme.colors.surface },
        ]}
      >
        <Pressable
          onPress={exportBackup}
          style={[
            styles.backupButton,
            { borderColor: theme.colors.outlineVariant },
          ]}
          accessibilityRole="button"
        >
          <Icon source="export-variant" size={18} color={theme.colors.primary} />
          <Text style={[styles.backupText, { color: theme.colors.onSurface }]}>
            {t("Export")}
          </Text>
        </Pressable>
        <Pressable
          onPress={restoreBackup}
          style={[
            styles.backupButton,
            { borderColor: theme.colors.outlineVariant },
          ]}
          accessibilityRole="button"
        >
          <Icon source="import" size={18} color={theme.colors.primary} />
          <Text style={[styles.backupText, { color: theme.colors.onSurface }]}>
            {t("Restore")}
          </Text>
        </Pressable>
      </View>
      <TabView
        navigationState={{ index: currentIndex, routes: getRoutes(t) }}
        renderScene={renderScene}
        onIndexChange={setCurrentIndex}
        initialLayout={{ width: layout.width }}
        renderTabBar={renderTabBar}
        style={{ backgroundColor: theme.colors.background }}
        sceneContainerStyle={{
          backgroundColor: theme.colors.background,
        }}
      />
    </Animated.View>
  );
};

export default BookmarksTabs;

const styles = StyleSheet.create({
  container: { flex: 1 },
  backupBar: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  backupButton: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },
  backupText: {
    fontSize: 13,
    fontWeight: "800",
  },
});
