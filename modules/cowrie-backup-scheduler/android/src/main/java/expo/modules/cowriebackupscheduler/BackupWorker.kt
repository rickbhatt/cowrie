package expo.modules.cowriebackupscheduler

import android.content.Context
import android.util.Log
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import expo.modules.interfaces.taskManager.TaskExecutionCallback
import expo.modules.interfaces.taskManager.TaskServiceProviderHelper
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull

/**
 * One run of the backup task, from either trigger. expo-task-manager starts the app's JS
 * without a screen if it isn't running, and calls the task; this waits until it finishes.
 */
class BackupWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    val service = TaskServiceProviderHelper.getTaskServiceImpl(applicationContext)
    if (service == null) {
      Log.e(BackupScheduler.TAG, "expo-task-manager isn't in this build")
      return Result.failure()
    }
    val consumers = service.getTaskConsumers(applicationContext.packageName)
      .filterIsInstance<BackupTaskConsumer>()
    Log.i(BackupScheduler.TAG, "Running the backup task (${consumers.size} registered)")

    for (consumer in consumers) {
      val finished = CompletableDeferred<Unit>()
      consumer.executeTask(TaskExecutionCallback { finished.complete(Unit) })
      // WorkManager stops a worker after 10 minutes.
      if (withTimeoutOrNull(RUN_TIMEOUT_MS) { finished.await() } == null) {
        Log.w(BackupScheduler.TAG, "The backup task didn't finish in time")
      }
    }
    Log.i(BackupScheduler.TAG, "Backup task finished")
    return Result.success()
  }

  private companion object {
    const val RUN_TIMEOUT_MS = 9 * 60 * 1000L
  }
}
