import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Icon, ProgressBar, useTheme } from "react-native-paper";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { useTranslation } from "react-i18next";
import Animated from "react-native-reanimated";
import { useAppAlert } from "../../components/AppAlertProvider";
import {
  AnimatedModalSheet,
  motionEntering,
} from "../../components/AnimationEngine";
import {
  BackupCancelledError,
  createBackupFile,
  restoreBackupFile,
} from "../../components/backupService";

const INITIAL_OPTIONS = {
  preferences: true,
  bookmarks: true,
  readingProgress: true,
  downloadedAudio: false,
};
const COMPLETION_FEEDBACK_MS = 300;

const formatBytes = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unitIndex]}`;
};

const formatDuration = (seconds, t) => {
  if (seconds < 60) return t("{{count}} sec", { count: seconds });
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return t("{{count}} min", { count: minutes });
  return t("{{count}} hr", { count: Math.ceil(minutes / 60) });
};

const BackupRestore = () => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { showAlert, showToast } = useAppAlert();
  const [options, setOptions] = useState(INITIAL_OPTIONS);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [operation, setOperation] = useState(null);
  const [cancelRequested, setCancelRequested] = useState(false);
  const lastProgressUpdate = useRef(0);
  const progressSnapshot = useRef(null);
  const transferSnapshot = useRef({
    stage: null,
    totalBytes: 0,
    transferredBytes: 0,
    timestamp: 0,
    bytesPerSecond: 0,
  });
  const operationController = useRef(null);

  const colors = theme.colors;
  const textColor = colors.onSurface || colors.textColor;
  const accentColor = colors.progressColor || colors.primary;
  const isRTL = i18n.dir() === "rtl";
  const rowDirection = isRTL ? "row-reverse" : "row";
  const textAlign = isRTL ? "right" : "left";
  const selectedCount = Object.values(options).filter(Boolean).length;
  const canExport = !busy && selectedCount > 0;

  useEffect(
    () => () => {
      if (progressSnapshot.current?.cancellable !== false) {
        operationController.current?.abort();
      }
    },
    [],
  );

  const updateProgress = useCallback((next) => {
    const now = Date.now();
    const previous = progressSnapshot.current;
    let progressUpdate = next;
    if (
      Number.isFinite(next.totalBytes) &&
      next.totalBytes > 0 &&
      Number.isFinite(next.transferredBytes)
    ) {
      const previousTransfer = transferSnapshot.current;
      const isNewTransfer =
        previousTransfer.stage !== next.stage ||
        previousTransfer.totalBytes !== next.totalBytes ||
        next.transferredBytes < previousTransfer.transferredBytes;
      let transfer = isNewTransfer
        ? {
            stage: next.stage,
            totalBytes: next.totalBytes,
            transferredBytes: next.transferredBytes,
            timestamp: now,
            bytesPerSecond: 0,
          }
        : previousTransfer;

      if (!isNewTransfer && next.transferredBytes > previousTransfer.transferredBytes) {
        const elapsed = (now - previousTransfer.timestamp) / 1000;
        const measuredSpeed =
          elapsed > 0
            ? (next.transferredBytes - previousTransfer.transferredBytes) / elapsed
            : 0;
        transfer = {
          ...previousTransfer,
          transferredBytes: next.transferredBytes,
          timestamp: now,
          bytesPerSecond: measuredSpeed > 0
            ? previousTransfer.bytesPerSecond > 0
              ? previousTransfer.bytesPerSecond * 0.7 + measuredSpeed * 0.3
              : measuredSpeed
            : previousTransfer.bytesPerSecond,
        };
      }

      transferSnapshot.current = transfer;
      progressUpdate = {
        ...next,
        bytesPerSecond: transfer.bytesPerSecond,
      };
    } else if (transferSnapshot.current.stage !== next.stage) {
      transferSnapshot.current = {
        stage: next.stage,
        totalBytes: 0,
        transferredBytes: 0,
        timestamp: now,
        bytesPerSecond: 0,
      };
    }

    if (
      progressUpdate.stage !== previous?.stage ||
      progressUpdate.progress === 0 ||
      progressUpdate.progress === 1 ||
      progressUpdate.cancellable !== previous?.cancellable ||
      now - lastProgressUpdate.current > 120
    ) {
      progressSnapshot.current = progressUpdate;
      setProgress(progressUpdate);
      lastProgressUpdate.current = now;
    }
  }, []);

  const requestCancel = useCallback(() => {
    const controller = operationController.current;
    if (
      !controller ||
      controller.signal.aborted ||
      progressSnapshot.current?.cancellable === false
    ) {
      return;
    }
    controller.abort();
    setCancelRequested(true);
  }, []);

  const toggleOption = (key) => {
    setOptions((current) => ({ ...current, [key]: !current[key] }));
  };

  const runRestore = useCallback(
    async (uri) => {
      if (operationController.current) return;
      const controller = new AbortController();
      operationController.current = controller;
      progressSnapshot.current = null;
      setOperation("restore");
      setCancelRequested(false);
      setBusy(true);
      setProgress({ stage: "read" });
      try {
        const result = await restoreBackupFile({
          uri,
          onProgress: updateProgress,
          signal: controller.signal,
        });
        await new Promise((resolve) =>
          setTimeout(resolve, COMPLETION_FEEDBACK_MS),
        );
        const skipped = result.audioFilesSkipped
          ? ` ${t("{{count}} existing audio files were kept.", {
              count: result.audioFilesSkipped,
            })}`
          : "";
        showToast(`${t("Backup restored successfully.")}${skipped}`, 4000);
      } catch (error) {
        if (
          controller.signal.aborted ||
          error instanceof BackupCancelledError
        ) {
          showToast(t("Restore cancelled."));
        } else {
          console.error("Backup restore failed:", error);
          showAlert(
            t("Restore failed"),
            error?.message || t("Could not restore this backup."),
          );
        }
      } finally {
        operationController.current = null;
        progressSnapshot.current = null;
        setBusy(false);
        setProgress(null);
        setOperation(null);
        setCancelRequested(false);
      }
    },
    [showAlert, showToast, t, updateProgress],
  );

  const exportBackup = async () => {
    if (busy || operationController.current) return;
    if (!Object.values(options).some(Boolean)) {
      showAlert(t("Choose backup contents"), t("Select at least one category to back up."));
      return;
    }
    const controller = new AbortController();
    operationController.current = controller;
    progressSnapshot.current = null;
    setOperation("backup");
    setCancelRequested(false);
    setBusy(true);
    setProgress({
      stage: options.downloadedAudio ? "scan" : "prepare",
    });
    let backupFile = null;
    try {
      const result = await createBackupFile({
        options,
        onProgress: updateProgress,
        signal: controller.signal,
      });
      backupFile = result.file;
      if (controller.signal.aborted) throw new BackupCancelledError();
      const sharingAvailable = await Sharing.isAvailableAsync();
      if (controller.signal.aborted) throw new BackupCancelledError();
      if (!sharingAvailable) {
        throw new Error(t("File sharing is not available on this device."));
      }
      updateProgress({ stage: "share", progress: 0 });
      await Sharing.shareAsync(result.file.uri, {
        mimeType: "application/octet-stream",
        dialogTitle: t("Export backup"),
        UTI: "public.data",
      });
      if (controller.signal.aborted) throw new BackupCancelledError();
      updateProgress({
        stage: "share",
        progress: 1,
        cancellable: false,
      });
      await new Promise((resolve) =>
        setTimeout(resolve, COMPLETION_FEEDBACK_MS),
      );
      showToast(t("Backup is ready to save or share."), 4000);
    } catch (error) {
      if (backupFile?.exists) {
        try {
          backupFile.delete();
        } catch (cleanupError) {
          console.warn("Could not remove temporary backup file:", cleanupError);
        }
      }
      if (
        controller.signal.aborted ||
        error instanceof BackupCancelledError
      ) {
        showToast(t("Backup cancelled."));
      } else {
        console.error("Backup export failed:", error);
        showAlert(
          t("Backup failed"),
          error?.message || t("Could not create the backup file."),
        );
      }
    } finally {
      operationController.current = null;
      progressSnapshot.current = null;
      setBusy(false);
      setProgress(null);
      setOperation(null);
      setCancelRequested(false);
    }
  };

  const chooseBackupFile = async () => {
    if (busy || operationController.current) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const uri = result.assets[0].uri;
      showAlert(
        t("Restore backup?"),
        t("This replaces backed-up preferences, bookmarks, and reading progress. Downloaded audio is added while valid files already on this device are kept."),
        [
          { text: t("Cancel"), style: "cancel" },
          {
            text: t("Restore"),
            style: "destructive",
            onPress: () => runRestore(uri),
          },
        ],
      );
    } catch (error) {
      console.error("Could not choose backup file:", error);
      showAlert(
        t("Restore failed"),
        error?.message || t("Could not open the selected backup file."),
      );
    }
  };

  const optionRows = [
    {
      key: "preferences",
      title: t("Preferences"),
      description: t("App language, theme, reader, reciter, and other settings."),
      icon: "tune-variant",
    },
    {
      key: "bookmarks",
      title: t("Bookmarks"),
      description: t("Saved Quran verses and Hadith bookmarks."),
      icon: "bookmark-outline",
    },
    {
      key: "readingProgress",
      title: t("Reading progress"),
      description: t("Reading position, listening position, and Khatam plan."),
      icon: "book-open-page-variant-outline",
    },
    {
      key: "downloadedAudio",
      title: t("Downloaded Quran audio"),
      description: t("Audio files are scanned when backup starts."),
      icon: "download",
    },
  ];

  const backupSteps = [
    ...(options.downloadedAudio
      ? [{ id: "scan", label: t("Scanning downloaded audio…") }]
      : []),
    { id: "prepare", label: t("Preparing backup contents…") },
    { id: "write", label: t("Writing backup file…") },
    { id: "finalize", label: t("Finalizing backup file…") },
    { id: "share", label: t("Saving or sharing backup…") },
  ];
  const restoreSteps = [
    { id: "read", label: t("Reading backup file…") },
    { id: "verify", label: t("Checking backup contents…") },
    { id: "extract", label: t("Extracting downloaded audio…") },
    { id: "validate", label: t("Verifying backup integrity…") },
    { id: "apply", label: t("Restoring app data…") },
    { id: "install", label: t("Adding downloaded audio…") },
    { id: "complete", label: t("Finishing…") },
  ];
  const operationSteps = operation === "backup" ? backupSteps : restoreSteps;

  return (
    <>
      <Animated.ScrollView
        entering={motionEntering("fadeUp", 0)}
        contentContainerStyle={styles.content}
        style={[styles.root, { backgroundColor: colors.background }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.infoCard,
            { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
          ]}
        >
          <View style={[styles.heroIcon, { backgroundColor: `${accentColor}18` }]}>
            <Icon source="archive-outline" size={25} color={accentColor} />
          </View>
          <Text style={[styles.heroTitle, { color: textColor, textAlign }]}>
            {t("Back up your app data")}
          </Text>
          <Text style={[styles.description, { color: colors.onSurfaceVariant || textColor, textAlign }]}>
            {t("Backup files are not encrypted or password-protected. Anyone with access to a file can view its contents, so store it somewhere private.")}
          </Text>
        </View>

        <View style={[styles.sectionHeading, { flexDirection: rowDirection }]}>
          <Text style={[styles.sectionTitle, { color: textColor, textAlign }]}>
            {t("Choose what to back up")}
          </Text>
          <View style={[styles.selectedBadge, { backgroundColor: `${accentColor}18` }]}>
            <Text style={[styles.selectedBadgeText, { color: accentColor }]}>
              {t("{{count}} selected", { count: selectedCount })}
            </Text>
          </View>
        </View>
      <View
        style={[
          styles.optionsCard,
          { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
        ]}
      >
        {optionRows.map((row, index) => {
          const checked = options[row.key];
          return (
            <Pressable
              key={row.key}
              onPress={() => toggleOption(row.key)}
              style={[
                styles.optionRow,
                { flexDirection: rowDirection },
                index < optionRows.length - 1 && {
                  borderBottomColor: colors.outlineVariant,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                },
              ]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              disabled={busy}
            >
              <View style={[styles.optionIcon, { backgroundColor: `${accentColor}15` }]}>
                <Icon source={row.icon} size={19} color={accentColor} />
              </View>
              <View style={styles.optionText}>
                <Text style={[styles.optionTitle, { color: textColor, textAlign }]}>
                  {row.title}
                </Text>
                <Text style={[styles.optionDescription, { color: colors.onSurfaceVariant || textColor, textAlign }]}>
                  {row.description}
                </Text>
              </View>
              <View
                style={[
                  styles.checkbox,
                  checked
                    ? { borderColor: accentColor, backgroundColor: accentColor }
                    : { borderColor: colors.outline },
                ]}
              >
                {checked ? <Icon source="check" size={15} color={colors.buttonText || "#fff"} /> : null}
              </View>
            </Pressable>
          );
        })}
        <View
          style={[
            styles.selectionActions,
            {
              flexDirection: rowDirection,
              borderTopColor: colors.outlineVariant,
            },
          ]}
        >
          <Pressable
            onPress={() =>
              setOptions({
                preferences: true,
                bookmarks: true,
                readingProgress: true,
                downloadedAudio: true,
              })
            }
            disabled={busy || selectedCount === optionRows.length}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.selectionActionText,
                { color: accentColor, opacity: selectedCount === optionRows.length ? 0.45 : 1 },
              ]}
            >
              {t("Select all")}
            </Text>
          </Pressable>
          <Pressable
            onPress={() =>
              setOptions({
                preferences: false,
                bookmarks: false,
                readingProgress: false,
                downloadedAudio: false,
              })
            }
            disabled={busy || selectedCount === 0}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.selectionActionText,
                { color: colors.error || accentColor, opacity: selectedCount === 0 ? 0.45 : 1 },
              ]}
            >
              {t("Clear selection")}
            </Text>
          </Pressable>
        </View>
      </View>
      {selectedCount === 0 ? (
        <Text
          style={[
            styles.emptySelectionHint,
            { color: colors.error || accentColor, textAlign },
          ]}
        >
          {t("Select at least one category to back up.")}
        </Text>
      ) : null}

      <Text style={[styles.sectionTitle, { color: textColor, textAlign }]}>
        {t("Create backup")}
      </Text>
      <View
        style={[
          styles.formCard,
          { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
        ]}
      >
        <ActionButton
          label={t("Create and export backup")}
          icon="archive-arrow-up-outline"
          color={accentColor}
          textColor={colors.buttonText || "#fff"}
          disabled={!canExport}
          onPress={exportBackup}
        />
      </View>

      <Text style={[styles.sectionTitle, { color: textColor, textAlign }]}>
        {t("Restore from backup")}
      </Text>
      <View
        style={[
          styles.formCard,
          { backgroundColor: colors.surface, borderColor: colors.outlineVariant },
        ]}
      >
        <ActionButton
          label={t("Choose backup file")}
          icon="folder-open-outline"
          color={accentColor}
          textColor={colors.buttonText || "#fff"}
          disabled={busy}
          onPress={chooseBackupFile}
        />
      </View>

      </Animated.ScrollView>
      <OperationProgressModal
        visible={busy}
        operation={operation}
        steps={operationSteps}
        progress={progress}
        cancelRequested={cancelRequested}
        onCancel={requestCancel}
        colors={colors}
        accentColor={accentColor}
        textColor={textColor}
        rowDirection={rowDirection}
        textAlign={textAlign}
        t={t}
      />
    </>
  );
};

const getStepProgress = (progress) => {
  if (!progress) return null;
  if (Number.isFinite(progress.progress)) {
    return Math.max(0, Math.min(1, progress.progress));
  }
  if (progress.totalBytes > 0) {
    return Math.max(
      0,
      Math.min(1, progress.transferredBytes / progress.totalBytes),
    );
  }
  if (progress.totalFiles > 0) {
    return Math.max(
      0,
      Math.min(1, progress.completedFiles / progress.totalFiles),
    );
  }
  return null;
};

const OperationProgressModal = ({
  visible,
  operation,
  steps,
  progress,
  cancelRequested,
  onCancel,
  colors,
  accentColor,
  textColor,
  rowDirection,
  textAlign,
  t,
}) => {
  const stageIndex = steps.findIndex((step) => step.id === progress?.stage);
  const currentIndex = stageIndex >= 0 ? stageIndex : 0;
  const activeRatio = getStepProgress(progress);
  const overallProgress =
    steps.length > 0
      ? Math.min(
          1,
          (currentIndex + (activeRatio ?? 0)) / steps.length,
        )
      : 0;
  const remainingBytes = Math.max(
    0,
    (progress?.totalBytes ?? 0) - (progress?.transferredBytes ?? 0),
  );
  const canEstimate =
    remainingBytes > 0 &&
    Number.isFinite(progress?.bytesPerSecond) &&
    progress.bytesPerSecond > 0;
  const remainingTime = canEstimate
    ? t("About {{time}}", {
        time: formatDuration(
          Math.max(
            1,
            Math.ceil(remainingBytes / progress.bytesPerSecond),
          ),
          t,
        ),
      })
    : t("Calculating…");
  const stepNumber =
    progress?.stage === "complete" ? steps.length : currentIndex + 1;
  const canCancel =
    !cancelRequested && progress?.cancellable !== false;
  const currentDetail =
    progress?.totalBytes > 0
      ? `${formatBytes(progress.transferredBytes)} / ${formatBytes(progress.totalBytes)}`
      : progress?.totalFiles > 0
        ? `${progress.completedFiles ?? 0} / ${progress.totalFiles} ${t("files")}`
        : progress?.stage === "scan"
          ? `${progress.files ?? 0} ${t("audio files found")}`
          : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.modalBackdrop} accessibilityViewIsModal>
        <AnimatedModalSheet
          entering="fadeUp"
          style={[
            styles.modalCard,
            { backgroundColor: colors.surface },
          ]}
        >
          <View style={[styles.modalHeader, { flexDirection: rowDirection }]}>
            <View
              style={[
                styles.modalHeroIcon,
                { backgroundColor: `${accentColor}18` },
              ]}
            >
              <Icon
                source={
                  operation === "backup"
                    ? "archive-outline"
                    : "backup-restore"
                }
                size={23}
                color={accentColor}
              />
            </View>
            <View style={styles.modalHeaderText}>
              <Text style={[styles.modalTitle, { color: textColor, textAlign }]}>
                {operation === "backup"
                  ? t("Creating backup")
                  : t("Restoring backup")}
              </Text>
              <Text
                style={[
                  styles.modalSubtitle,
                  { color: colors.onSurfaceVariant || textColor, textAlign },
                ]}
              >
                {cancelRequested
                  ? t("Cancelling operation…")
                  : progress?.cancellable === false
                    ? t("Finishing safely…")
                    : steps[currentIndex]?.label}
              </Text>
            </View>
          </View>

          <View style={styles.overallProgress}>
            <View
              style={[
                styles.overallProgressLabel,
                { flexDirection: rowDirection },
              ]}
            >
              <Text style={[styles.progressCaption, { color: textColor }]}>
                {t("Step {{current}} of {{total}}", {
                  current: stepNumber,
                  total: steps.length,
                })}
              </Text>
              <Text style={[styles.progressCaption, { color: accentColor }]}>
                {Math.round(overallProgress * 100)}%
              </Text>
            </View>
            <ProgressBar
              progress={overallProgress}
              color={accentColor}
              style={styles.overallProgressBar}
            />
            <Text
              style={[
                styles.estimatedTime,
                { color: colors.onSurfaceVariant || textColor, textAlign },
              ]}
            >
              {t("Estimated time remaining: {{time}}", {
                time: remainingTime,
              })}
            </Text>
          </View>

          <ScrollView
            style={styles.stepList}
            contentContainerStyle={styles.stepListContent}
            showsVerticalScrollIndicator={false}
          >
            {steps.map((step, index) => {
              const isDone =
                progress?.stage === "complete" ||
                index < currentIndex ||
                (index === currentIndex && activeRatio === 1);
              const isActive = !isDone && index === currentIndex;
              const ratio = isDone ? 1 : isActive ? activeRatio : 0;
              const rowColor = isDone || isActive
                ? accentColor
                : colors.outline;

              return (
                <View
                  key={step.id}
                  style={[
                    styles.stepCard,
                    {
                      borderColor: isActive
                        ? `${accentColor}70`
                        : colors.outlineVariant,
                      backgroundColor: isActive
                        ? `${accentColor}09`
                        : colors.background,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.stepHeader,
                      { flexDirection: rowDirection },
                    ]}
                  >
                    {isDone ? (
                      <Icon
                        source="check-circle-outline"
                        size={19}
                        color={accentColor}
                      />
                    ) : isActive && activeRatio === null ? (
                      <ActivityIndicator size="small" color={accentColor} />
                    ) : (
                      <Icon
                        source="circle-outline"
                        size={19}
                        color={rowColor}
                      />
                    )}
                    <Text
                      style={[
                        styles.stepTitle,
                        {
                          color: isActive || isDone
                            ? textColor
                            : colors.onSurfaceVariant || textColor,
                          textAlign,
                        },
                      ]}
                    >
                      {step.label}
                    </Text>
                    {isActive && ratio !== null ? (
                      <Text style={[styles.stepPercent, { color: accentColor }]}>
                        {Math.round(ratio * 100)}%
                      </Text>
                    ) : null}
                  </View>
                  <ProgressBar
                    progress={ratio ?? 0}
                    indeterminate={
                      isActive && ratio === null && !cancelRequested
                    }
                    color={rowColor}
                    style={styles.stepProgressBar}
                  />
                  {isActive && currentDetail ? (
                    <Text
                      style={[
                        styles.stepDetail,
                        {
                          color: colors.onSurfaceVariant || textColor,
                          textAlign,
                        },
                      ]}
                    >
                      {currentDetail}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={onCancel}
            disabled={!canCancel}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.cancelButton,
              {
                flexDirection: rowDirection,
                borderColor: canCancel
                  ? colors.outline
                  : colors.outlineVariant,
                backgroundColor: canCancel
                  ? colors.background
                  : colors.elevation?.level1 || colors.background,
                opacity: pressed && canCancel ? 0.75 : 1,
              },
            ]}
          >
            {cancelRequested ? (
              <ActivityIndicator size="small" color={accentColor} />
            ) : (
              <Icon
                source={canCancel ? "close-circle-outline" : "shield-check-outline"}
                size={19}
                color={canCancel ? colors.error || accentColor : accentColor}
              />
            )}
            <Text
              style={[
                styles.cancelButtonText,
                { color: canCancel ? colors.error || accentColor : textColor },
              ]}
            >
              {cancelRequested
                ? t("Cancelling operation…")
                : canCancel
                  ? t("Cancel operation")
                  : t("Finishing safely…")}
            </Text>
          </Pressable>
        </AnimatedModalSheet>
      </View>
    </Modal>
  );
};

const ActionButton = ({ label, icon, color, textColor, disabled, onPress }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    style={({ pressed }) => [
      styles.actionButton,
      { backgroundColor: color, opacity: disabled ? 0.55 : pressed ? 0.8 : 1 },
    ]}
  >
    <Icon source={icon} size={19} color={textColor} />
    <Text style={[styles.actionText, { color: textColor }]}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 18,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "92%",
    borderRadius: 24,
    padding: 18,
    overflow: "hidden",
    elevation: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  modalHeader: {
    alignItems: "center",
    gap: 12,
    marginBottom: 17,
  },
  modalHeroIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  modalHeaderText: { flex: 1, gap: 4 },
  modalTitle: { fontSize: 17, fontWeight: "700" },
  modalSubtitle: { fontSize: 12, lineHeight: 17 },
  overallProgress: { gap: 8, marginBottom: 13 },
  overallProgressLabel: {
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressCaption: { fontSize: 12, fontWeight: "700" },
  overallProgressBar: { height: 6, borderRadius: 4 },
  estimatedTime: { fontSize: 11 },
  stepList: { maxHeight: 390, minHeight: 100, flexGrow: 0, flexShrink: 1 },
  stepListContent: { gap: 8, paddingVertical: 2 },
  stepCard: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 12,
    gap: 9,
  },
  stepHeader: { alignItems: "center", gap: 8 },
  stepTitle: { flex: 1, fontSize: 12, fontWeight: "600" },
  stepPercent: { fontSize: 11, fontWeight: "700" },
  stepProgressBar: { height: 5, borderRadius: 3 },
  stepDetail: { fontSize: 11 },
  cancelButton: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
  },
  cancelButtonText: { fontSize: 14, fontWeight: "700" },
  infoCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    marginBottom: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  heroIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  heroTitle: { fontSize: 19, fontWeight: "700", marginBottom: 7 },
  description: { fontSize: 14, lineHeight: 21 },
  sectionHeading: {
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 5,
    marginBottom: -3,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", flex: 1 },
  selectedBadge: {
    minWidth: 72,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedBadgeText: { fontSize: 12, fontWeight: "700" },
  emptySelectionHint: { fontSize: 12, lineHeight: 17, marginTop: -7 },
  optionsCard: {
    borderWidth: 1,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
  optionRow: {
    minHeight: 78,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  optionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  optionText: { flex: 1, gap: 3 },
  optionTitle: { fontSize: 14, fontWeight: "700" },
  optionDescription: { fontSize: 12, lineHeight: 17 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  selectionActions: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectionActionText: { fontSize: 13, fontWeight: "700", paddingVertical: 10 },
  formCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 17,
    gap: 9,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
  actionButton: {
    minHeight: 54,
    borderRadius: 15,
    marginTop: 7,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  actionText: { fontSize: 14, fontWeight: "700" },
});

export default BackupRestore;
