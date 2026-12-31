package expo.modules.qurandownloadnotification

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

private const val DOWNLOAD_CHANNEL_ID = "quran_download_progress"
private const val DOWNLOAD_NOTIFICATION_ID = 7431

class QuranAudioDownloadService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Quran audio download"
    val message = intent?.getStringExtra(EXTRA_MESSAGE) ?: "Download in progress"
    val progress = intent?.getIntExtra(EXTRA_PROGRESS, 0) ?: 0
    val serviceType =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
      } else {
        0
      }
    ensureChannel()
    ServiceCompat.startForeground(
      this,
      DOWNLOAD_NOTIFICATION_ID,
      createNotification(title, message, progress),
      serviceType
    )
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    startRequested = false
    super.onDestroy()
  }

  private fun createNotification(title: String, message: String, progress: Int): Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
      ?.apply {
        action = Intent.ACTION_VIEW
        data = Uri.parse("zad-al-huda://ReciterSelect")
        flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
      }
    val contentIntent = launchIntent?.let {
      PendingIntent.getActivity(
        this,
        DOWNLOAD_NOTIFICATION_ID,
        it,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    return NotificationCompat.Builder(this, DOWNLOAD_CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(title)
      .setContentText(message)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setOngoing(true)
      .setProgress(100, progress.coerceIn(0, 100), false)
      .apply {
        if (contentIntent != null) setContentIntent(contentIntent)
      }
      .build()
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(DOWNLOAD_CHANNEL_ID) == null) {
      manager.createNotificationChannel(
        NotificationChannel(
          DOWNLOAD_CHANNEL_ID,
          "Quran audio downloads",
          NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
          description = "Progress for downloaded Quran recitations"
          setSound(null, null)
          enableVibration(false)
          setShowBadge(false)
        }
      )
    }
  }

  companion object {
    @Volatile
    var startRequested = false

    const val EXTRA_TITLE = "title"
    const val EXTRA_MESSAGE = "message"
    const val EXTRA_PROGRESS = "progress"
  }
}
