package expo.modules.cowriebackupscheduler

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.Calendar
import java.util.concurrent.TimeUnit

/** When the backup task runs, from the task's options (set in JS). */
data class BackupScheduleOptions(
  val chargingIntervalMinutes: Long,
  val alarmHour: Int,
  val alarmMinute: Int,
) {
  companion object {
    fun from(options: Map<String, Any?>?): BackupScheduleOptions = BackupScheduleOptions(
      chargingIntervalMinutes = (options?.get("chargingIntervalMinutes") as? Number)?.toLong() ?: 12 * 60,
      alarmHour = (options?.get("alarmHour") as? Number)?.toInt() ?: 23,
      alarmMinute = (options?.get("alarmMinute") as? Number)?.toInt() ?: 0,
    )
  }
}

/**
 * Two independent triggers for the backup task, so a phone that holds one back (battery
 * savers, an app not opened for days) still gets the other:
 *
 * - A periodic WorkManager job that needs the phone charging and online. While a phone
 *   charges, Android lifts the Doze and app standby limits, so this runs on most nights.
 * - A daily inexact alarm (no exact-alarm permission needed) at about the set time, allowed
 *   while idle. It queues a one-time job that needs only a network connection (expedited on
 *   Android 12+), and sets the next day's alarm.
 *
 * Both run the same JS task, which decides whether a backup is due, so the two never back
 * up twice in a day. The schedule is kept in shared preferences, so a reboot or an app
 * update can set the alarm again without loading JS.
 */
object BackupScheduler {
  const val TAG = "CowrieBackup"
  const val ACTION_ALARM = "expo.modules.cowriebackupscheduler.ALARM"

  private const val PREFS = "cowrie_backup_scheduler"
  private const val KEY_ENABLED = "enabled"
  private const val KEY_ALARM_AT = "alarm_at"
  private const val KEY_ALARM_HOUR = "alarm_hour"
  private const val KEY_ALARM_MINUTE = "alarm_minute"

  private const val CHARGING_WORK = "cowrie-backup-charging"
  private const val ALARM_WORK = "cowrie-backup-alarm"

  private fun prefs(context: Context) =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Schedules both triggers, or updates them. Safe to call on every app start. */
  fun enable(context: Context, options: BackupScheduleOptions) {
    val prefs = prefs(context)
    val timeChanged = prefs.getInt(KEY_ALARM_HOUR, -1) != options.alarmHour ||
      prefs.getInt(KEY_ALARM_MINUTE, -1) != options.alarmMinute
    val editor = prefs.edit()
      .putBoolean(KEY_ENABLED, true)
      .putInt(KEY_ALARM_HOUR, options.alarmHour)
      .putInt(KEY_ALARM_MINUTE, options.alarmMinute)
    // A new time replaces the alarm already set for the old one.
    if (timeChanged) editor.remove(KEY_ALARM_AT)
    editor.commit()

    val constraints = Constraints.Builder()
      .setRequiresCharging(true)
      .setRequiredNetworkType(NetworkType.CONNECTED)
      .build()
    val request = PeriodicWorkRequestBuilder<BackupWorker>(
      options.chargingIntervalMinutes,
      TimeUnit.MINUTES,
    ).setConstraints(constraints).build()
    // UPDATE keeps the job's timing, so calling this on every start doesn't push it back.
    WorkManager.getInstance(context).enqueueUniquePeriodicWork(
      CHARGING_WORK,
      ExistingPeriodicWorkPolicy.UPDATE,
      request,
    )

    armAlarm(context)
    Log.i(TAG, "Scheduled: charging job every ${options.chargingIntervalMinutes} min, alarm at ${options.alarmHour}:${options.alarmMinute}")
  }

  /** Cancels both triggers. */
  fun disable(context: Context) {
    prefs(context).edit().clear().commit()
    val workManager = WorkManager.getInstance(context)
    workManager.cancelUniqueWork(CHARGING_WORK)
    workManager.cancelUniqueWork(ALARM_WORK)
    alarmManager(context).cancel(alarmIntent(context))
    Log.i(TAG, "Cancelled")
  }

  /** After a reboot or an app update: sets the alarm again if the backup is scheduled. */
  fun restore(context: Context) {
    if (prefs(context).getBoolean(KEY_ENABLED, false)) armAlarm(context)
  }

  /** The daily alarm went off: sets tomorrow's and queues a run. */
  fun onAlarm(context: Context) {
    val prefs = prefs(context)
    if (!prefs.getBoolean(KEY_ENABLED, false)) return
    prefs.edit().remove(KEY_ALARM_AT).commit()
    armAlarm(context)

    val builder = OneTimeWorkRequestBuilder<BackupWorker>()
      .setConstraints(
        Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build(),
      )
    // Expedited work runs as a foreground service before Android 12, which needs a
    // notification; there the job runs as a regular one.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
    }
    WorkManager.getInstance(context)
      .enqueueUniqueWork(ALARM_WORK, ExistingWorkPolicy.KEEP, builder.build())
    Log.i(TAG, "Alarm: queued a backup run")
  }

  /**
   * Sets the alarm for the saved time, or for the next set time of day if there's none still
   * to come. Setting it again for the same time replaces it, so this is safe to repeat.
   */
  private fun armAlarm(context: Context) {
    val prefs = prefs(context)
    val now = System.currentTimeMillis()
    var at = prefs.getLong(KEY_ALARM_AT, 0)
    if (at <= now) {
      at = nextTimeOfDay(
        now,
        prefs.getInt(KEY_ALARM_HOUR, 21),
        prefs.getInt(KEY_ALARM_MINUTE, 0),
      )
      prefs.edit().putLong(KEY_ALARM_AT, at).commit()
    }
    alarmManager(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarmIntent(context))
    Log.i(TAG, "Alarm set for $at")
  }

  private fun nextTimeOfDay(now: Long, hour: Int, minute: Int): Long {
    val calendar = Calendar.getInstance().apply {
      timeInMillis = now
      set(Calendar.HOUR_OF_DAY, hour)
      set(Calendar.MINUTE, minute)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    if (calendar.timeInMillis <= now) calendar.add(Calendar.DAY_OF_YEAR, 1)
    return calendar.timeInMillis
  }

  private fun alarmManager(context: Context) =
    context.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  private fun alarmIntent(context: Context): PendingIntent = PendingIntent.getBroadcast(
    context,
    0,
    Intent(context, BackupAlarmReceiver::class.java).setAction(ACTION_ALARM),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )
}
