import { Platform } from "react-native";
import {
  AndroidImportance,
  AndroidNotificationPriority,
} from "expo-notifications";
import * as Notifications from "expo-notifications";
import AndroidDownloadNotification from "../modules/quran-download-notification";

const DOWNLOAD_NOTIFICATION_CHANNEL = "quran_bulk_download_silent";
const DOWNLOAD_COMPLETE_NOTIFICATION_CHANNEL = "quran_download_complete";
const DOWNLOAD_NOTIFICATION_IDENTIFIER = "quran_bulk_audio_download_v2";
const DOWNLOAD_ACTIVE_CATEGORY = "quran_download_active";
const DOWNLOAD_PAUSED_CATEGORY = "quran_download_paused";
const DOWNLOAD_PAUSE_ACTION = "quran_download_pause";
const DOWNLOAD_RESUME_ACTION = "quran_download_resume";
const LEGACY_DOWNLOAD_NOTIFICATION_IDENTIFIERS = [
  "quran_bulk_audio_download",
  DOWNLOAD_NOTIFICATION_IDENTIFIER,
];

let lastNotificationUpdateAt = 0;
let notificationUpdateQueue = Promise.resolve();
let notificationPermissionGranted = false;
let expoFallbackNotificationPosted = false;

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export const prepareDownloadNotification = async () => {
  if (Platform.OS === "ios") {
    await Promise.all([
      Notifications.setNotificationCategoryAsync(DOWNLOAD_ACTIVE_CATEGORY, [
        {
          identifier: DOWNLOAD_PAUSE_ACTION,
          buttonTitle: "Pause",
          options: { opensAppToForeground: false },
        },
      ]),
      Notifications.setNotificationCategoryAsync(DOWNLOAD_PAUSED_CATEGORY, [
        {
          identifier: DOWNLOAD_RESUME_ACTION,
          buttonTitle: "Resume",
          options: { opensAppToForeground: false },
        },
      ]),
    ]);
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(
      DOWNLOAD_COMPLETE_NOTIFICATION_CHANNEL,
      {
        name: "Quran download completion",
        importance: AndroidImportance.DEFAULT,
        sound: null,
        enableVibrate: false,
        vibrationPattern: [],
        showBadge: false,
      },
    );
    if (!AndroidDownloadNotification) {
      await Notifications.setNotificationChannelAsync(
        DOWNLOAD_NOTIFICATION_CHANNEL,
        {
          name: "Quran audio downloads",
          importance: AndroidImportance.LOW,
          sound: null,
          enableVibrate: false,
          vibrationPattern: [],
          showBadge: false,
        },
      );
    }
    for (const identifier of LEGACY_DOWNLOAD_NOTIFICATION_IDENTIFIERS) {
      await Notifications.dismissNotificationAsync(identifier);
    }
  }

  const permission = await Notifications.requestPermissionsAsync();
  notificationPermissionGranted = permission.granted;
  lastNotificationUpdateAt = 0;
  expoFallbackNotificationPosted = false;
  return permission.granted;
};

export const updateDownloadNotification = async ({
  title,
  percent,
  completed,
  total,
  downloadedBytes = 0,
  totalBytes = null,
  totalBytesApproximate = false,
  finished = false,
  cancelled = false,
  paused = false,
  failed = 0,
}) => {
  const hasAndroidProgressNotification =
    Platform.OS === "android" && AndroidDownloadNotification != null;
  if (!notificationPermissionGranted && !hasAndroidProgressNotification) return;

  if (
    Platform.OS === "android" &&
    !hasAndroidProgressNotification &&
    expoFallbackNotificationPosted &&
    !finished &&
    !cancelled &&
    !paused
  ) {
    return;
  }

  const now = Date.now();
  if (
    !finished &&
    !cancelled &&
    !paused &&
    now - lastNotificationUpdateAt < 1000
  ) {
    return;
  }
  lastNotificationUpdateAt = now;

  const safePercent = Math.max(0, Math.min(100, Math.round(percent)));
  const sizeLabel =
    Number.isFinite(totalBytes) && totalBytes > 0
      ? `${formatBytes(downloadedBytes)} / ${totalBytesApproximate ? "~" : ""}${formatBytes(totalBytes)}`
      : `${formatBytes(downloadedBytes)} / total size unknown`;
  const body = finished
    ? ""
    : cancelled
      ? `Download cancelled · ${safePercent}% · ${sizeLabel}`
      : paused
        ? `Paused · ${safePercent}% · ${sizeLabel} · ${completed}/${total} files`
        : `${safePercent}% · ${sizeLabel} · ${completed}/${total} files`;

  notificationUpdateQueue = notificationUpdateQueue.then(async () => {
    try {
      if (finished || cancelled) {
        if (Platform.OS === "android" && hasAndroidProgressNotification) {
          try {
            await AndroidDownloadNotification.dismiss();
          } catch (error) {
            console.warn("Unable to dismiss native Quran download notification:", error);
          }
        }
        if (notificationPermissionGranted) {
          try {
            await Notifications.dismissNotificationAsync(
              DOWNLOAD_NOTIFICATION_IDENTIFIER,
            );
          } catch (error) {
            console.warn("Unable to dismiss Quran download progress notification:", error);
          }
        }
        expoFallbackNotificationPosted = false;
        if (finished && notificationPermissionGranted) {
          const subject = title.replace(/^Downloading\s+/i, "") || "Quran audio";
          const completionTitle = failed
            ? "Quran download finished with errors"
            : "Quran download completed";
          const completionBody = failed
            ? `${subject} · ${failed} files failed · ${completed}/${total} files · ${sizeLabel}`
            : `${subject} · ${sizeLabel} · ${completed}/${total} files`;
          await Notifications.scheduleNotificationAsync({
            content: {
              title: completionTitle,
              body: completionBody,
              data: { screen: "ReciterSelect" },
              sound: false,
              vibrate: [],
              sticky: false,
              channelId:
                Platform.OS === "android"
                  ? DOWNLOAD_COMPLETE_NOTIFICATION_CHANNEL
                  : undefined,
              priority:
                Platform.OS === "android"
                  ? AndroidNotificationPriority.DEFAULT
                  : undefined,
            },
            trigger: null,
          });
        }
        return;
      }

      if (hasAndroidProgressNotification) {
        await AndroidDownloadNotification.update(
          title,
          body,
          safePercent,
          !paused,
        );
      } else {
        await Notifications.scheduleNotificationAsync({
          identifier: DOWNLOAD_NOTIFICATION_IDENTIFIER,
          content: {
            title,
            body,
            data: { screen: "ReciterSelect" },
            categoryIdentifier:
              Platform.OS === "ios"
                ? paused
                  ? DOWNLOAD_PAUSED_CATEGORY
                  : DOWNLOAD_ACTIVE_CATEGORY
                : undefined,
            sound: false,
            vibrate: [],
            sticky: Platform.OS === "android" && !paused,
            channelId:
              Platform.OS === "android"
                ? DOWNLOAD_NOTIFICATION_CHANNEL
                : undefined,
            autoDismiss: false,
            priority:
              Platform.OS === "android"
                ? AndroidNotificationPriority.LOW
                : undefined,
          },
          trigger: null,
        });
        if (Platform.OS === "android") {
          expoFallbackNotificationPosted = true;
        }
      }
    } catch (error) {
      console.warn("Unable to update Quran audio download notification:", error);
    }
  });
  return notificationUpdateQueue;
};
