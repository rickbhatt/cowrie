package expo.modules.cowriebackupscheduler

import expo.modules.interfaces.taskManager.TaskManagerInterface
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private class TaskManagerMissingException :
  CodedException("expo-task-manager isn't in this build")

/**
 * Registers the JS backup task (defined with expo-task-manager) to run while the app is
 * closed, from a charging job and a daily alarm (see BackupScheduler).
 */
class CowrieBackupSchedulerModule : Module() {
  private val taskManager: TaskManagerInterface
    get() = appContext.legacyModule<TaskManagerInterface>() ?: throw TaskManagerMissingException()

  override fun definition() = ModuleDefinition {
    Name("CowrieBackupScheduler")

    AsyncFunction("registerTaskAsync") { taskName: String, options: Map<String, Any?> ->
      taskManager.registerTask(taskName, BackupTaskConsumer::class.java, options)
    }

    AsyncFunction("unregisterTaskAsync") { taskName: String ->
      taskManager.unregisterTask(taskName, BackupTaskConsumer::class.java)
    }
  }
}
