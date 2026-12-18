package expo.modules.cowriebackupscheduler

import android.content.Context
import android.util.Log
import expo.modules.interfaces.taskManager.TaskConsumer
import expo.modules.interfaces.taskManager.TaskConsumerInterface
import expo.modules.interfaces.taskManager.TaskExecutionCallback
import expo.modules.interfaces.taskManager.TaskInterface
import expo.modules.interfaces.taskManager.TaskManagerUtilsInterface

/**
 * The backup task as expo-task-manager sees it. The task service saves registered tasks and
 * restores them (calling `didRegister`) whenever the app's process starts, with or without
 * a screen, so the schedule is set again on every start.
 */
class BackupTaskConsumer(context: Context?, taskManagerUtils: TaskManagerUtilsInterface?) :
  TaskConsumer(context, taskManagerUtils), TaskConsumerInterface {

  private var task: TaskInterface? = null

  override fun taskType(): String = "cowrie-backup"

  override fun didRegister(task: TaskInterface) {
    this.task = task
    context?.let { BackupScheduler.enable(it, BackupScheduleOptions.from(task.options)) }
  }

  override fun didUnregister() {
    task = null
    context?.let { BackupScheduler.disable(it) }
  }

  override fun setOptions(options: Map<String, Any>?) {
    context?.let { BackupScheduler.enable(it, BackupScheduleOptions.from(options)) }
  }

  /** Runs the JS task; `callback` is called once it has finished. */
  fun executeTask(callback: TaskExecutionCallback) {
    val current = task
    if (current == null) {
      Log.w(BackupScheduler.TAG, "No backup task to run")
      callback.onFinished(emptyMap())
      return
    }
    taskManagerUtils.executeTask(current, null, callback)
  }
}
