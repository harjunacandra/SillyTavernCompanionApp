package expo.modules.generationservice

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * Foreground service that keeps the React Native process out of Android's cached state while
 * a reply is being generated.
 *
 * App generation is client-side: JS reads the SSE body and only stops reading when the answer
 * is complete. A backgrounded app gets frozen by the cached-app freezer, the socket stalls and
 * the reply is cut off. While this service runs, the process stays foreground-importance, so
 * the stream reader keeps running with the activity in the background.
 */
class GenerationForegroundService : Service() {

  companion object {
    const val ACTION_START = "expo.modules.generationservice.action.START"
    const val ACTION_STOP = "expo.modules.generationservice.action.STOP"
    const val EXTRA_TEXT = "expo.modules.generationservice.extra.TEXT"

    private const val CHANNEL_ID = "stc_generation"
    private const val NOTIFICATION_ID = 4711
    private const val FALLBACK_TEXT = "Generating reply…"

    /** Hard stop so a crashed JS side can never leave an ongoing notification behind. */
    private const val MAX_LIFETIME_MS = 20 * 60 * 1000L
  }

  private val handler = Handler(Looper.getMainLooper())
  private val timeout = Runnable { stopSelf() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    createChannel()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }

    val text = intent?.getStringExtra(EXTRA_TEXT) ?: FALLBACK_TEXT
    val notification = buildNotification(text)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    handler.removeCallbacks(timeout)
    handler.postDelayed(timeout, MAX_LIFETIME_MS)
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(timeout)
    super.onDestroy()
  }

  private fun createChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Reply generation",
      NotificationManager.IMPORTANCE_LOW,
    ).apply {
      description = "Keeps a reply generating while the app is in the background."
      setShowBadge(false)
    }
    manager.createNotificationChannel(channel)
  }

  private fun buildNotification(text: String): Notification {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      Notification.Builder(this)
    }

    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    if (launchIntent != null) {
      val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      builder.setContentIntent(PendingIntent.getActivity(this, 0, launchIntent, flags))
    }

    val smallIcon = applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.stat_sys_download
    builder
      .setSmallIcon(smallIcon)
      .setContentTitle(packageManager.getApplicationLabel(applicationInfo))
      .setContentText(text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .setCategory(Notification.CATEGORY_PROGRESS)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    }

    return builder.build()
  }
}
