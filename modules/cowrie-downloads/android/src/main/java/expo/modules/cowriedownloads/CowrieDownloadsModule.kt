package expo.modules.cowriedownloads

import android.content.ContentResolver
import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.annotation.RequiresApi
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

private class DownloadsUnavailableException :
  CodedException("Saving to Downloads needs Android 10 or later")

private class DownloadsWriteException(reason: String) :
  CodedException("Couldn't save to Downloads: $reason")

/**
 * Saves a file from the app's cache to the phone's public Downloads folder through
 * MediaStore. Android 10+ only, and it needs no storage permission there.
 */
class CowrieDownloadsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CowrieDownloads")

    Function("isAvailable") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
    }

    AsyncFunction("saveToDownloads") { sourceUri: String, fileName: String, mimeType: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw DownloadsUnavailableException()
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      save(context.contentResolver, sourceUri, fileName, mimeType)
    }
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun save(
    resolver: ContentResolver,
    sourceUri: String,
    fileName: String,
    mimeType: String
  ): Map<String, String> {
    val path = Uri.parse(sourceUri).path ?: throw DownloadsWriteException("bad source $sourceUri")
    val source = File(path)
    if (!source.exists()) throw DownloadsWriteException("$sourceUri doesn't exist")

    val values = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
      put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
      put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }
    val collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    val item = resolver.insert(collection, values)
      ?: throw DownloadsWriteException("MediaStore didn't create the file")

    try {
      val output = resolver.openOutputStream(item)
        ?: throw DownloadsWriteException("couldn't open the file for writing")
      output.use { out -> source.inputStream().use { it.copyTo(out) } }
      val done = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
      resolver.update(item, done, null, null)
    } catch (error: Exception) {
      resolver.delete(item, null, null)
      throw error
    }

    // A file of the same name is kept: MediaStore names this one "… (1).pdf".
    val savedName = resolver.query(
      item, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME), null, null, null
    )?.use { cursor -> if (cursor.moveToFirst()) cursor.getString(0) else null } ?: fileName

    return mapOf("uri" to item.toString(), "name" to savedName)
  }
}
