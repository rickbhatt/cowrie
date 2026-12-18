# expo-task-manager builds BackupTaskConsumer by reflection, with the (Context, TaskManagerUtilsInterface)
# constructor, so R8 must keep its name and constructor.
-keep class expo.modules.cowriebackupscheduler.** {*;}
