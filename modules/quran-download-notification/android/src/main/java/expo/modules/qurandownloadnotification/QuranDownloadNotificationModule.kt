package expo.modules.qurandownloadnotification

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL_ID = "quran_download_progress"
private const val NOTIFICATION_ID = 7431

class QuranDownloadNotificationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("QuranDownloadNotification")

    AsyncFunction("update") { title: String, message: String, progress: Int, ongoing: Boolean ->
      showNotification(title, message, progress, ongoing)
    }

    AsyncFunction("dismiss") {
      val context = appContext.applicationContext
      context.stopService(Intent(context, QuranAudioDownloadService::class.java))
      QuranAudioDownloadService.startRequested = false
      notificationManager().cancel(NOTIFICATION_ID)
    }
  }

  private fun showNotification(title: String, message: String, progress: Int, ongoing: Boolean) {
    val context = appContext.applicationContext
    val manager = notificationManager()
    ensureChannel(context, manager)
    if (!QuranAudioDownloadService.startRequested) {
      ContextCompat.startForegroundService(
        context,
        Intent(context, QuranAudioDownloadService::class.java).apply {
          putExtra(QuranAudioDownloadService.EXTRA_TITLE, title)
          putExtra(QuranAudioDownloadService.EXTRA_MESSAGE, message)
          putExtra(QuranAudioDownloadService.EXTRA_PROGRESS, progress.coerceIn(0, 100))
        }
      )
      QuranAudioDownloadService.startRequested = true
    }

    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?.apply {
        action = Intent.ACTION_VIEW
        data = Uri.parse("zad-al-huda://ReciterSelect")
        flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(
        context,
        NOTIFICATION_ID,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    val builder = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(title)
      .setContentText(message)
      .setStyle(NotificationCompat.BigTextStyle().bigText(message))
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setOngoing(true)
      .setAutoCancel(false)
      .setProgress(100, progress.coerceIn(0, 100), false)

    if (contentIntent != null) {
      builder.setContentIntent(contentIntent)
    }

    val actionName = if (ongoing) "pause" else "resume"
    val actionTitle = if (ongoing) "Pause" else "Resume"
    val actionIcon = if (ongoing) {
      android.R.drawable.ic_media_pause
    } else {
      android.R.drawable.ic_media_play
    }
    val actionIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?.apply {
        action = Intent.ACTION_VIEW
        data = Uri.parse("zad-al-huda://ReciterSelect?downloadAction=$actionName")
        flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
      ?.let {
        PendingIntent.getActivity(
          context,
          NOTIFICATION_ID + if (ongoing) 1 else 2,
          it,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      }

    if (actionIntent != null) {
      builder.addAction(actionIcon, actionTitle, actionIntent)
    }

    manager.notify(NOTIFICATION_ID, builder.build())
  }

  private fun ensureChannel(context: Context, manager: NotificationManager) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      manager.getNotificationChannel(CHANNEL_ID) == null
    ) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Quran audio downloads",
        NotificationManager.IMPORTANCE_DEFAULT
      ).apply {
        description = "Progress for downloaded Quran recitations"
        setSound(null, null)
        enableVibration(false)
        vibrationPattern = longArrayOf(0L)
        setShowBadge(false)
      }
      manager.createNotificationChannel(channel)
    }
  }

  private fun notificationManager(): NotificationManager =
    appContext.applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
}
