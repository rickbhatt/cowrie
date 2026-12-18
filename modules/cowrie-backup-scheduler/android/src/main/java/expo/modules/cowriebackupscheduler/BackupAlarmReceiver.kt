package expo.modules.cowriebackupscheduler

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The daily backup alarm, and setting it again after a reboot or an app update. */
class BackupAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      BackupScheduler.ACTION_ALARM -> BackupScheduler.onAlarm(context)
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED ->
        BackupScheduler.restore(context)
    }
  }
}
