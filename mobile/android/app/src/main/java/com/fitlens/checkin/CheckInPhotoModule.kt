package com.fitlens.checkin

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max

/**
 * Local-only check-in photo capture & picker.
 * Photos are downscaled and stored privately in app filesDir/checkin-photos
 * and never uploaded.
 */
class CheckInPhotoModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var pendingPromise: Promise? = null
  private var pendingFile: File? = null

  private val activityListener: ActivityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQ_TAKE_PHOTO && requestCode != REQ_PICK_PHOTO) return
      val promise = pendingPromise ?: return
      val target = pendingFile
      pendingPromise = null
      pendingFile = null

      if (resultCode != Activity.RESULT_OK) {
        target?.delete()
        promise.resolve(null)
        return
      }

      try {
        when (requestCode) {
          REQ_TAKE_PHOTO -> {
            if (target == null || !target.exists() || target.length() == 0L) {
              target?.delete()
              promise.resolve(null)
              return
            }
            compressInPlace(target)
            promise.resolve("file://${target.absolutePath}")
          }
          REQ_PICK_PHOTO -> {
            val uri = data?.data
            if (uri == null) {
              promise.resolve(null)
              return
            }
            val dest = newPhotoFile()
            copyAndCompress(uri, dest)
            promise.resolve("file://${dest.absolutePath}")
          }
        }
      } catch (e: Throwable) {
        target?.delete()
        promise.reject("E_PHOTO_PROCESS", e.message ?: "Could not save photo.", e)
      }
    }
  }

  init {
    reactContext.addActivityEventListener(activityListener)
  }

  override fun getName(): String = "FitLensCheckInPhoto"

  @ReactMethod
  fun takePhoto(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No active screen available.")
      return
    }
    if (pendingPromise != null) {
      promise.reject("E_BUSY", "Another photo request is already open.")
      return
    }
    try {
      val file = newPhotoFile()
      val authority = "${reactContext.packageName}.checkin.fileprovider"
      val contentUri = FileProvider.getUriForFile(reactContext, authority, file)
      val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
        putExtra(MediaStore.EXTRA_OUTPUT, contentUri)
        addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      pendingPromise = promise
      pendingFile = file
      activity.startActivityForResult(intent, REQ_TAKE_PHOTO)
    } catch (e: Throwable) {
      pendingPromise = null
      pendingFile?.delete()
      pendingFile = null
      promise.reject("E_CAMERA_LAUNCH", e.message ?: "Could not open camera.", e)
    }
  }

  @ReactMethod
  fun pickPhoto(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No active screen available.")
      return
    }
    if (pendingPromise != null) {
      promise.reject("E_BUSY", "Another photo request is already open.")
      return
    }
    try {
      val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
        type = "image/*"
        addCategory(Intent.CATEGORY_OPENABLE)
      }
      pendingPromise = promise
      pendingFile = null
      activity.startActivityForResult(Intent.createChooser(intent, "Choose check-in photo"), REQ_PICK_PHOTO)
    } catch (e: Throwable) {
      pendingPromise = null
      promise.reject("E_PICKER_LAUNCH", e.message ?: "Could not open photo picker.", e)
    }
  }

  @ReactMethod
  fun deletePhoto(uri: String, promise: Promise) {
    try {
      if (!uri.startsWith("file://")) {
        promise.resolve(false)
        return
      }
      val dir = photoDir().canonicalFile
      val file = File(Uri.parse(uri).path ?: "").canonicalFile
      if (!file.path.startsWith(dir.path + File.separator)) {
        promise.resolve(false)
        return
      }
      promise.resolve(file.exists() && file.delete())
    } catch (_: Throwable) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun shareCheckInCard(payload: ReadableMap, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "No active screen available.")
      return
    }
    try {
      val data = CheckInShareData(
        title = payload.getString("title")?.takeIf { it.isNotBlank() } ?: "Workout Check-in",
        dateLabel = payload.getString("dateLabel") ?: "",
        durationMin = if (payload.hasKey("durationMin")) payload.getInt("durationMin") else 0,
        setCount = if (payload.hasKey("setCount")) payload.getInt("setCount") else 0,
        exerciseCount = if (payload.hasKey("exerciseCount")) payload.getInt("exerciseCount") else 0,
        rpe = if (payload.hasKey("rpe")) payload.getInt("rpe") else 5,
        effortName = payload.getString("effortName")?.takeIf { it.isNotBlank() } ?: "Moderate",
        effortColor = payload.getString("effortColor")?.takeIf { it.isNotBlank() } ?: "#365B48",
        headline = payload.getString("headline")?.takeIf { it.isNotBlank() } ?: "A little stronger.",
        photoUri = if (payload.hasKey("photoUri") && !payload.isNull("photoUri")) payload.getString("photoUri") else null,
      )

      val shareDir = File(reactContext.cacheDir, "checkin-share")
      if (!shareDir.exists()) shareDir.mkdirs()
      val outFile = File(shareDir, "fitlens-checkin.png")
      CheckInShareCardRenderer.renderToFile(reactContext, data, outFile)

      val authority = "${reactContext.packageName}.checkin.fileprovider"
      val contentUri = FileProvider.getUriForFile(reactContext, authority, outFile)

      val baseIntent = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        putExtra(Intent.EXTRA_STREAM, contentUri)
        clipData = ClipData.newRawUri("FitLens Check-in", contentUri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }

      val pm = reactContext.packageManager
      val fbPackage = listOf("com.facebook.katana", "com.facebook.lite").firstOrNull { pkg ->
        val probe = Intent(baseIntent).setPackage(pkg)
        pm.resolveActivity(probe, PackageManager.MATCH_DEFAULT_ONLY) != null
      }

      if (fbPackage != null) {
        val fbIntent = Intent(baseIntent).setPackage(fbPackage)
        val targets = pm.queryIntentActivities(fbIntent, PackageManager.MATCH_DEFAULT_ONLY)
        for (info in targets) {
          reactContext.grantUriPermission(
            info.activityInfo.packageName,
            contentUri,
            Intent.FLAG_GRANT_READ_URI_PERMISSION,
          )
        }
        activity.startActivity(Intent.createChooser(fbIntent, "Share to Facebook"))
        promise.resolve("facebook")
      } else {
        activity.startActivity(Intent.createChooser(baseIntent, "Share check-in"))
        promise.resolve("chooser")
      }
    } catch (e: Throwable) {
      promise.reject("E_SHARE_CARD", e.message ?: "Could not share check-in card.", e)
    }
  }

  private fun photoDir(): File {
    val dir = File(reactContext.filesDir, "checkin-photos")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  private fun newPhotoFile(): File =
    File(photoDir(), "ci-${System.currentTimeMillis()}.jpg")

  private fun compressInPlace(file: File) {
    val orientation = try {
      ExifInterface(file.absolutePath).getAttributeInt(
        ExifInterface.TAG_ORIENTATION,
        ExifInterface.ORIENTATION_NORMAL,
      )
    } catch (_: Throwable) {
      ExifInterface.ORIENTATION_NORMAL
    }
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.absolutePath, bounds)
    val opts = BitmapFactory.Options().apply {
      inSampleSize = computeSampleSize(bounds.outWidth, bounds.outHeight)
    }
    val decoded = BitmapFactory.decodeFile(file.absolutePath, opts)
      ?: throw IllegalStateException("Could not decode captured photo.")
    val finalBitmap = orientAndScale(decoded, orientation)
    try {
      FileOutputStream(file).use { out ->
        finalBitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)
      }
    } finally {
      if (finalBitmap !== decoded) finalBitmap.recycle()
      decoded.recycle()
    }
  }

  private fun copyAndCompress(uri: Uri, dest: File) {
    val resolver = reactContext.contentResolver
    val orientation = try {
      resolver.openInputStream(uri)?.use { stream ->
        ExifInterface(stream).getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_NORMAL,
        )
      } ?: ExifInterface.ORIENTATION_NORMAL
    } catch (_: Throwable) {
      ExifInterface.ORIENTATION_NORMAL
    }
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    val opts = BitmapFactory.Options().apply {
      inSampleSize = computeSampleSize(bounds.outWidth, bounds.outHeight)
    }
    val decoded = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, opts) }
      ?: throw IllegalStateException("Could not read selected photo.")
    val finalBitmap = orientAndScale(decoded, orientation)
    try {
      FileOutputStream(dest).use { out ->
        finalBitmap.compress(Bitmap.CompressFormat.JPEG, JPEG_QUALITY, out)
      }
    } finally {
      if (finalBitmap !== decoded) finalBitmap.recycle()
      decoded.recycle()
    }
  }

  private fun computeSampleSize(width: Int, height: Int): Int {
    var sample = 1
    var longest = max(width, height)
    while (longest / 2 >= MAX_DIMENSION) {
      sample *= 2
      longest /= 2
    }
    return sample
  }

  private fun orientAndScale(bitmap: Bitmap, orientation: Int): Bitmap {
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
    }
    val longest = max(bitmap.width, bitmap.height)
    if (longest > MAX_DIMENSION) {
      val scale = MAX_DIMENSION.toFloat() / longest.toFloat()
      matrix.postScale(scale, scale)
    }
    return if (matrix.isIdentity) bitmap
    else Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  companion object {
    private const val REQ_TAKE_PHOTO = 4101
    private const val REQ_PICK_PHOTO = 4102
    private const val MAX_DIMENSION = 1080
    private const val JPEG_QUALITY = 82
  }
}
