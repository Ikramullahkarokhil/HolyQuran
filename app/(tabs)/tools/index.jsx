import { Link, useFocusEffect } from "expo-router";
import React, {
  useMemo,
  useCallback,
  memo,
  useState,
  useRef,
} from "react";
import {
  ScrollView,
  TextInput,
  StyleSheet,
  View,
  Text,
  Pressable,
  Platform,
} from "react-native";
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { useTheme, Icon } from "react-native-paper";
import { useTranslation } from "react-i18next";
import { useAppLanguageStore } from "../../../components/store/store";
import { motionEntering } from "../../../components/AnimationEngine";
import {
  getTextAlignment,
  getWritingDirection,
  getFlexDirection,
} from "../../../components/utils/rtlUtils";
import {
  getInfoLanguageField,
  getLocalizedInfoText,
  INFO_BOOKS,
} from "../../../components/infoBooks";
import useToolsStore from "../../../components/store/useToolsStore";

const CATEGORIES = [
  { id: "all", label: "All topics" },
  { id: "study", label: "Study" },
  { id: "reflection", label: "Reflection" },
  { id: "practice", label: "Practice" },
  { id: "challenge", label: "Challenges" },
];

const CATEGORY_LABEL_MAP = CATEGORIES.reduce((acc, item) => {
  acc[item.id] = item.label;
  return acc;
}, {});

const RAW_TOOLS = [
  {
    id: "khatam",
    category: "practice",
    titleKey: "Khatam Plan",
    descriptionKey: "Complete the Quran with a simple Para-by-Para plan",
    icon: "book-check-outline",
    href: { pathname: "Khatam" },
    accent: "#0f766e",
    accentBackground: "rgba(15, 118, 110, 0.12)",
  },
  {
    id: "hadith",
    category: "study",
    titleKey: "Hadith",
    descriptionKey: "Explore sacred narrations",
    icon: "book-open-variant",
    href: { pathname: "HadithCollections" },
    accent: "#2563eb",
    accentBackground: "rgba(37, 99, 235, 0.12)",
  },
  {
    id: "daily",
    category: "reflection",
    titleKey: "Verse & Hadith of the Day",
    descriptionKey: "Learn verses and hadiths of the day",
    icon: "lightbulb-outline",
    href: { pathname: "IslamicHistory" },
    accent: "#16a34a",
    accentBackground: "rgba(22, 163, 74, 0.12)",
  },
  {
    id: "ashara",
    category: "study",
    titleKey: "Ten Promised Companions",
    descriptionKey:
      "Learn the stories of the ten companions promised Paradise.",
    icon: "account-group-outline",
    href: { pathname: "AsharaMubashara" },
    accent: "#b7791f",
    accentBackground: "rgba(183, 121, 31, 0.12)",
  },
  {
    id: "duas",
    category: "study",
    titleKey: "Islamic duas",
    descriptionKey: "Explore supplications from the Quran and Hadith",
    icon: "hands-pray",
    href: { pathname: "QuranicDuas" },
    accent: "#12836b",
    accentBackground: "rgba(18, 131, 107, 0.12)",
  },
  {
    id: "tasbih",
    category: "practice",
    titleKey: "Tasbih",
    descriptionKey: "Practice remembrance",
    icon: "counter",
    href: { pathname: "Tazbih" },
    accent: "#db2777",
    accentBackground: "rgba(219, 39, 119, 0.12)",
  },
  {
    id: "qibla",
    category: "practice",
    titleKey: "Qibla Compass",
    descriptionKey: "Find the direction of the Kaaba",
    icon: "compass-outline",
    href: { pathname: "Qibla" },
    accent: "#12836b",
    accentBackground: "rgba(18, 131, 107, 0.12)",
  },
  {
    id: "quiz",
    category: "challenge",
    titleKey: "Quran Challenge",
    descriptionKey: "Test your Quran knowledge",
    icon: "brain",
    href: { pathname: "QuranQuiz" },
    accent: "#7c3aed",
    accentBackground: "rgba(124, 58, 237, 0.12)",
  },
];

const buildLocalizedCards = (t, language) => {
  const toolCards = RAW_TOOLS.map((item) => {
    const title = t(item.titleKey);
    const description = t(item.descriptionKey);
    const categoryLabel = t(CATEGORY_LABEL_MAP[item.category] || item.category);
    const searchBlob =
      `${title} ${description} ${categoryLabel}`.toLocaleLowerCase();

    return {
      ...item,
      title,
      description,
      categoryLabel,
      searchBlob,
    };
  });

  const infoCards = INFO_BOOKS.map((book) => {
    const languageField = getInfoLanguageField(language);
    const originalTitle = getLocalizedInfoText(book.data.title, languageField);
    const originalDescription = getLocalizedInfoText(
      book.data.description,
      languageField,
    );
    const title = getLocalizedInfoText(book.toolTitle, languageField);
    const description = getLocalizedInfoText(
      book.toolDescription,
      languageField,
    );
    const categoryLabel = t(CATEGORY_LABEL_MAP[book.category]);

    return {
      id: `info-${book.id}`,
      category: book.category,
      title,
      description,
      categoryLabel,
      compactDescription: true,
      icon: book.icon,
      accent: book.accent,
      accentBackground: book.accentBackground,
      href: { pathname: book.route },
      searchBlob: [
        title,
        description,
        originalTitle,
        originalDescription,
        ...Object.values(book.data.title),
        ...Object.values(book.data.description),
      ]
        .join(" ")
        .toLocaleLowerCase(),
    };
  });

  return [...toolCards, ...infoCards];
};

const FilterChip = memo(({ category, active, onSelect, theme, writingDir }) => {
  const label = category.label;
  return (
    <Pressable
      onPress={() => onSelect(category.id)}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.filterChip,
        {
          backgroundColor: active ? theme.colors.primary : theme.colors.surface,
          borderColor: active
            ? theme.colors.primary
            : theme.colors.outlineVariant,
          opacity: pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      <Text
        style={[
          styles.filterText,
          {
            color: active
              ? theme.colors.onPrimary || "#ffffff"
              : theme.colors.onSurfaceVariant,
            writingDirection: writingDir,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
});
FilterChip.displayName = "FilterChip";

const ToolCard = memo(
  ({
    card,
    isRtl,
    flexDir,
    textAlign,
    writingDir,
    theme,
    index,
    isFavorite,
    onFavorite,
    onOpen,
  }) => {
    const scale = useSharedValue(1);

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
    }));

    const onPressIn = useCallback(() => {
      // Reanimated shared values are intentionally mutated on the UI thread.
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(0.975, {
        damping: 20,
        stiffness: 340,
      });
    }, [scale]);

    const onPressOut = useCallback(() => {
      // Reanimated shared values are intentionally mutated on the UI thread.
      // eslint-disable-next-line react-hooks/immutability
      scale.value = withSpring(1, {
        damping: 16,
        stiffness: 290,
      });
    }, [scale]);

    const rippleColor =
      theme.colors.ripple ||
      theme.colors.primaryContainer ||
      "rgba(0, 0, 0, 0.08)";

    return (
      <Link
        href={card.href}
        asChild
        accessibilityRole="button"
        accessibilityLabel={`${card.title}. ${card.description}`}
      >
        <Pressable
          onPress={() => onOpen(card.id)}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          android_ripple={{
            color: rippleColor,
            borderless: false,
            foreground: true,
          }}
        >
          <Animated.View
            entering={
              index < 7 ? FadeInDown.delay(index * 35).duration(260) : undefined
            }
            style={styles.cardWrapper}
          >
            <Animated.View
              style={[
                styles.card,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.outlineVariant,
                  flexDirection: flexDir,
                },
                animatedStyle,
              ]}
            >
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: card.accentBackground },
                ]}
              >
                <Icon source={card.icon} size={24} color={card.accent} />
              </View>

              <View
                style={[styles.textContainer, isRtl && styles.textContainerRtl]}
              >
                <View style={[styles.cardTopRow, { flexDirection: flexDir }]}>
                  <Text
                    style={[
                      styles.cardTitle,
                      {
                        color: theme.colors.onSurface,
                        textAlign,
                        writingDirection: writingDir,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {card.title}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.cardDescription,
                    {
                      color: theme.colors.onSurfaceVariant,
                      textAlign,
                      writingDirection: writingDir,
                    },
                  ]}
                  numberOfLines={card.compactDescription ? 1 : 2}
                >
                  {card.description}
                </Text>

                <View style={[styles.metaRow, { flexDirection: flexDir }]}>
                  <View
                    style={[
                      styles.categoryPill,
                      { backgroundColor: card.accentBackground },
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryPillText,
                        { color: card.accent, writingDirection: writingDir },
                      ]}
                      numberOfLines={1}
                    >
                      {card.categoryLabel}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.actionsWrap}>
                <Pressable
                  onPress={(event) => {
                    event?.stopPropagation?.();
                    onFavorite(card.id);
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isFavorite }}
                  accessibilityLabel={`${isFavorite ? "Remove" : "Add"} ${card.title} favorite`}
                  style={styles.favoriteButton}
                >
                  <Icon
                    source={isFavorite ? "star" : "star-outline"}
                    size={21}
                    color={isFavorite ? card.accent : theme.colors.onSurfaceVariant}
                  />
                </Pressable>
                <Icon
                  source={isRtl ? "chevron-left" : "chevron-right"}
                  size={22}
                  color={theme.colors.onSurfaceVariant}
                />
              </View>
            </Animated.View>
          </Animated.View>
        </Pressable>
      </Link>
    );
  },
  (prev, next) =>
    prev.card === next.card &&
    prev.isRtl === next.isRtl &&
    prev.flexDir === next.flexDir &&
    prev.textAlign === next.textAlign &&
    prev.writingDir === next.writingDir &&
    prev.theme === next.theme &&
    prev.index === next.index &&
    prev.isFavorite === next.isFavorite &&
    prev.onFavorite === next.onFavorite &&
    prev.onOpen === next.onOpen,
);
ToolCard.displayName = "ToolCard";

const EmptyState = memo(({ t, textAlign, writingDir, theme, onReset }) => (
  <View style={styles.emptyState}>
    <View
      style={[
        styles.emptyIcon,
        {
          backgroundColor:
            theme.colors.primaryContainer || "rgba(37, 99, 235, 0.12)",
        },
      ]}
    >
      <Icon
        source="text-search"
        size={28}
        color={theme.colors.onPrimaryContainer || theme.colors.primary}
      />
    </View>

    <Text
      style={[
        styles.emptyTitle,
        {
          color: theme.colors.onSurface,
          textAlign,
          writingDirection: writingDir,
        },
      ]}
    >
      {t("No matching topics")}
    </Text>

    <Text
      style={[
        styles.emptyDescription,
        {
          color: theme.colors.onSurfaceVariant,
          textAlign,
          writingDirection: writingDir,
        },
      ]}
    >
      {t("Try another search or choose a different topic.")}
    </Text>

    <Pressable
      onPress={onReset}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.resetButton,
        {
          backgroundColor: theme.colors.primary,
          opacity: pressed ? 0.86 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
      ]}
    >
      <Text
        style={[
          styles.resetButtonText,
          { color: theme.colors.onPrimary || "#ffffff" },
        ]}
      >
        {t("Show all topics")}
      </Text>
    </Pressable>
  </View>
));
EmptyState.displayName = "EmptyState";

const CardSeparator = () => <View style={styles.cardSeparator} />;

const keyExtractor = (item) => item.id;

const Tools = () => {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useAppLanguageStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const favorites = useToolsStore((state) => state.favorites);
  const recent = useToolsStore((state) => state.recent);
  const usageCounts = useToolsStore((state) => state.usageCounts);
  const toggleFavorite = useToolsStore((state) => state.toggleFavorite);
  const markRecent = useToolsStore((state) => state.markRecent);
  const pendingRecentRef = useRef(null);
  const toolsListRef = useRef(null);

  useFocusEffect(
    useCallback(() => {
      const pendingId = pendingRecentRef.current;
      if (pendingId) {
        pendingRecentRef.current = null;
        markRecent(pendingId);
        requestAnimationFrame(() => {
          toolsListRef.current?.scrollToOffset({
            offset: 0,
            animated: true,
          });
        });
      }
      return () => {};
    }, [markRecent]),
  );

  const flexDir = getFlexDirection(language);
  const textAlign = getTextAlignment(language);
  const writingDir = getWritingDirection(language);
  const isRtl = textAlign === "right";

  const cards = useMemo(() => buildLocalizedCards(t, language), [language, t]);

  const localizedCategories = useMemo(
    () =>
      CATEGORIES.map((cat) => ({
        ...cat,
        label: t(cat.label),
      })),
    [t],
  );

  const filteredCards = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    const matches = cards.filter((card) => {
      if (selectedCategory !== "all" && card.category !== selectedCategory) {
        return false;
      }
      if (!query) return true;
      return card.searchBlob.includes(query);
    });
    return [...matches].sort((a, b) => {
      const usageDiff =
        (usageCounts?.[b.id] || 0) - (usageCounts?.[a.id] || 0);
      if (usageDiff !== 0) return usageDiff;
      const recentA = recent.indexOf(a.id);
      const recentB = recent.indexOf(b.id);
      const favoriteDiff =
        Number(favorites.includes(b.id)) - Number(favorites.includes(a.id));
      if (favoriteDiff !== 0) return favoriteDiff;
      if (recentA === -1 && recentB === -1) return 0;
      if (recentA === -1) return 1;
      if (recentB === -1) return -1;
      return recentA - recentB;
    });
  }, [
    cards,
    favorites,
    recent,
    searchQuery,
    selectedCategory,
    usageCounts,
  ]);

  const handleClearSearch = useCallback(() => {
    setSearchQuery("");
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedCategory("all");
  }, []);

  const handleSelectCategory = useCallback((categoryId) => {
    setSelectedCategory(categoryId);
  }, []);

  const handleOpenTool = useCallback((id) => {
    pendingRecentRef.current = id;
  }, []);

  const renderItem = useCallback(
    ({ item, index }) => (
      <ToolCard
        card={item}
        isRtl={isRtl}
        flexDir={flexDir}
        textAlign={textAlign}
        writingDir={writingDir}
        theme={theme}
        index={index}
        isFavorite={favorites.includes(item.id)}
        onFavorite={toggleFavorite}
        onOpen={handleOpenTool}
      />
    ),
    [
      favorites,
      flexDir,
      isRtl,
      handleOpenTool,
      textAlign,
      theme,
      toggleFavorite,
      writingDir,
    ],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.listHeader}>
        <Animated.View
          entering={FadeInDown.duration(300)}
          style={[styles.pageHeading, { flexDirection: flexDir }]}
        >
          <Text
            style={[
              styles.pageTitle,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          >
            {t("learn")}
          </Text>
          <View
            style={[
              styles.topicCount,
              {
                flexDirection: flexDir,
                backgroundColor:
                  theme.colors.surfaceVariant || "rgba(128, 128, 128, 0.1)",
              },
            ]}
          >
            <Icon
              source="view-grid-outline"
              size={14}
              color={theme.colors.primary}
            />
            <Text
              style={[
                styles.topicCountText,
                {
                  color: theme.colors.primary,
                  writingDirection: writingDir,
                },
              ]}
            >
              {cards.length} {t("topics")}
            </Text>
          </View>
        </Animated.View>

        <View
          style={[
            styles.searchWrap,
            {
              backgroundColor: theme.colors.surface,
              borderColor:
                searchQuery.length > 0
                  ? theme.colors.primary
                  : theme.colors.outlineVariant,
              flexDirection: flexDir,
            },
          ]}
        >
          <Icon
            source="magnify"
            size={21}
            color={
              searchQuery.length > 0
                ? theme.colors.primary
                : theme.colors.onSurfaceVariant
            }
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t("Search learning topics")}
            placeholderTextColor={theme.colors.onSurfaceVariant}
            accessibilityLabel={t("Search learning topics")}
            returnKeyType="search"
            autoCorrect={false}
            style={[
              styles.searchInput,
              {
                color: theme.colors.onSurface,
                textAlign,
                writingDirection: writingDir,
              },
            ]}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={handleClearSearch}
              accessibilityRole="button"
              accessibilityLabel={t("Clear search")}
              hitSlop={8}
              style={styles.clearSearch}
            >
              <Icon
                source="close-circle"
                size={19}
                color={theme.colors.onSurfaceVariant}
              />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.sectionBlock}>
          <View style={[styles.browseHeader, { flexDirection: flexDir }]}>
            <Text
              style={[
                styles.browseTitle,
                {
                  color: theme.colors.onSurface,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {t("Browse by topic")}
            </Text>
            <Text
              style={[
                styles.resultsCount,
                {
                  color: theme.colors.onSurfaceVariant,
                  textAlign,
                  writingDirection: writingDir,
                },
              ]}
            >
              {filteredCards.length} {t("topics")}
            </Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.filters, { flexDirection: flexDir }]}
          >
            {localizedCategories.map((category) => (
              <FilterChip
                key={category.id}
                category={category}
                active={selectedCategory === category.id}
                onSelect={handleSelectCategory}
                theme={theme}
                writingDir={writingDir}
              />
            ))}
          </ScrollView>
        </View>
      </View>
    ),
    [
      cards.length,
      filteredCards.length,
      flexDir,
      handleClearSearch,
      handleSelectCategory,
      localizedCategories,
      searchQuery,
      selectedCategory,
      t,
      textAlign,
      theme,
      writingDir,
    ],
  );

  const emptyList = useMemo(
    () => (
      <EmptyState
        t={t}
        textAlign={textAlign}
        writingDir={writingDir}
        theme={theme}
        onReset={handleResetFilters}
      />
    ),
    [handleResetFilters, t, textAlign, theme, writingDir],
  );

  return (
    <Animated.FlatList
      entering={motionEntering("fadeUp", 0)}
      ref={toolsListRef}
      data={filteredCards}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={emptyList}
      ItemSeparatorComponent={CardSeparator}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        filteredCards.length === 0 && styles.emptyListContent,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
      initialNumToRender={7}
      maxToRenderPerBatch={7}
      windowSize={6}
      removeClippedSubviews={Platform.OS === "android"}
    />
  );
};

export default Tools;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 32,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  listHeader: {
    gap: 14,
    marginBottom: 14,
  },
  pageHeading: {
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 34,
  },
  topicCount: {
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  topicCountText: {
    fontSize: 11,
    fontWeight: "700",
  },
  pageTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  searchWrap: {
    minHeight: 50,
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    fontSize: 14,
    paddingVertical: 0,
  },
  clearSearch: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionBlock: {
    gap: 10,
  },
  browseHeader: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  browseTitle: {
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: -0.1,
  },
  resultsCount: {
    fontSize: 12,
    fontWeight: "600",
  },
  filters: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 36,
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "700",
  },
  cardSeparator: {
    height: 12,
  },
  cardWrapper: {
    width: "100%",
  },
  card: {
    width: "100%",
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
    paddingHorizontal: 14,
    alignItems: "center",
    minHeight: 96,
    gap: 13,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  iconWrap: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  textContainer: {
    flex: 1,
    justifyContent: "center",
    gap: 5,
  },
  textContainerRtl: {
    alignItems: "flex-end",
  },
  cardTopRow: {
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.1,
    flexShrink: 1,
  },
  cardDescription: {
    fontSize: 13,
    fontWeight: "400",
    lineHeight: 18,
  },
  metaRow: {
    alignItems: "center",
    marginTop: 2,
  },
  categoryPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  actionsWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  favoriteButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 48,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  emptyDescription: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 6,
  },
  resetButton: {
    marginTop: 18,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  resetButtonText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
