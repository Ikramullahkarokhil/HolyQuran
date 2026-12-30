import { useWindowDimensions, StyleSheet } from "react-native";
import React from "react";
import { TabView, SceneMap, TabBar } from "react-native-tab-view";
import HadithBookmarks from "./HadithBookmarks";
import QuranBookmark from "./QuranBookmarks";
import { useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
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
});
