package expo.modules.qurandownloadnotification

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL_ID = "quran_download_progress"
private const val NOTIFICATION_TAG = "quran-download"
private const val NOTIFICATION_ID = 7431

class QuranDownloadNotificationModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("QuranDownloadNotification")

    AsyncFunction("update") { title: String, message: String, progress: Int, ongoing: Boolean ->
      showNotification(title, message, progress, ongoing)
    }

    AsyncFunction("dismiss") {
      notificationManager().cancel(NOTIFICATION_TAG, NOTIFICATION_ID)
    }
  }

  private fun showNotification(title: String, message: String, progress: Int, ongoing: Boolean) {
    val context = appContext.applicationContext
    val manager = notificationManager()
    ensureChannel(context, manager)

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
      .setOngoing(ongoing)
      .setAutoCancel(!ongoing)
      .setProgress(100, progress.coerceIn(0, 100), false)

    if (contentIntent != null) {
      builder.setContentIntent(contentIntent)
    }

    manager.notify(NOTIFICATION_TAG, NOTIFICATION_ID, builder.build())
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
