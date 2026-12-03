package com.fitlens.activity

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioAttributes
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.speech.tts.TextToSpeech
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import com.facebook.react.bridge.Promise
import com.fitlens.MainActivity
import com.fitlens.R
import org.json.JSONObject
import java.util.Locale
import kotlin.math.max

/** The service and the React bridge access the recording on the main thread. */
internal data class Recording(
  val id: String,
  val kind: String,
  val title: String,
  val startedAt: Long,
  val gps: Boolean,
  val goalType: String,
  val goalValue: Double,
  val voice: Boolean,
  val weightKg: Double? = null,
  var elapsedMs: Long = 0,
  var sinceMs: Long? = null,
  var meters: Double = 0.0,
  var hasFix: Boolean = false,
  var activeKcal: Double = 0.0,
  var reached: Boolean = false,
  var spokenKm: Int = 0,
  var finished: Boolean = false,
  var wallElapsedMs: Long? = null,
  val route: WorkoutRoute = WorkoutRoute(),
  val ascent: WorkoutAscent = WorkoutAscent(),
) {
  fun elapsed(): Long = (elapsedMs + (sinceMs?.let {
    max(0L, SystemClock.elapsedRealtime() - it)
  } ?: 0)).coerceAtMost(MAX_DURATION)

  fun markFinished() {
    finished = true
    wallElapsedMs = max(elapsed(), System.currentTimeMillis() - startedAt)
  }

  fun snapshot(includeRoute: Boolean = finished): JSONObject = JSONObject().apply {
    put("id", id)
    put("kind", kind)
    put("title", title)
    put("startedAt", startedAt)
    put("gps", gps)
    put("goalType", goalType)
    put("goalValue", goalValue)
    put("voice", voice)
    put("elapsedMs", elapsed())
    wallElapsedMs?.let { put("wallElapsedMs", it) }
    if (includeRoute) put("route", route.json())
    put("meters", meters)
    put("hasFix", hasFix)
    ascent.meters?.let { put("elevationM", it) }
    weightKg?.let {
      put("weightKg", it)
      put("activeKcal", activeKcal)
    }
    put("reached", reached)
    put("spokenKm", spokenKm)
    put("phase", if (finished) "finished" else if (sinceMs == null) "paused" else "running")
  }

  companion object {
    const val MAX_DURATION = 86_400_000L

    fun recover(json: JSONObject) = Recording(
      id = json.getString("id"), kind = json.getString("kind"), title = json.getString("title"),
      startedAt = json.getLong("startedAt"), gps = json.getBoolean("gps"),
      goalType = json.getString("goalType"), goalValue = json.getDouble("goalValue"),
      voice = json.getBoolean("voice"), elapsedMs = json.getLong("elapsedMs"),
      weightKg = json.optDouble("weightKg").takeIf { it in 20.0..400.0 },
      activeKcal = json.optDouble("activeKcal", 0.0).takeIf { it.isFinite() && it >= 0 } ?: 0.0,
      meters = json.getDouble("meters"), hasFix = json.getBoolean("hasFix"),
      reached = json.getBoolean("reached"), spokenKm = json.getInt("spokenKm"),
      finished = json.getString("phase") == "finished",
      wallElapsedMs = json.optLong("wallElapsedMs", -1).takeIf { it >= 0 },
      route = WorkoutRoute.recover(json.optJSONArray("route")),
      ascent = WorkoutAscent(json.optDouble("elevationM").takeIf { it.isFinite() && it >= 0 }),
    )
  }
}

class LiveActivityService : Service(), LocationListener {
  private val handler = Handler(Looper.getMainLooper())
  private val locations by lazy { getSystemService(LocationManager::class.java) }
  private var lastFix: Location? = null
  private var speech: TextToSpeech? = null
  private var speechReady = false
  private var pendingSpeech: String? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var lastCheckpoint = 0L
  private val tick = object : Runnable {
    override fun run() {
      val state = recording ?: return
      if (state.sinceMs == null) return
      checkGoal(state)
      if (state.elapsed() >= Recording.MAX_DURATION) {
        finish()
        return
      }
      if (SystemClock.elapsedRealtime() - lastCheckpoint >= 10_000) checkpoint()
      handler.postDelayed(this, 1000)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val request = pendingStart.also { pendingStart = null }
    if (request == null) {
      if (instance !== this) stopSelf()
      return START_NOT_STICKY
    }
    val (state, promise) = request
    try {
      if (Build.VERSION.SDK_INT >= 26) {
        getSystemService(NotificationManager::class.java).createNotificationChannel(
          NotificationChannel(CHANNEL, "Workout recording", NotificationManager.IMPORTANCE_LOW),
        )
      }
      val type = when {
        state.gps && Build.VERSION.SDK_INT >= 29 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION
        Build.VERSION.SDK_INT >= 34 -> ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
        else -> 0
      }
      state.sinceMs = SystemClock.elapsedRealtime()
      ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(state), type)
      if (state.gps) startLocationUpdates()
      instance = this
      recording = state
      if (state.voice) {
        speech = TextToSpeech(this) { result ->
          handler.post {
            if (instance === this && result == TextToSpeech.SUCCESS) {
              speech?.language = Locale.ENGLISH
              speech?.setAudioAttributes(AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build())
              speechReady = true
              pendingSpeech?.let(::say)
              pendingSpeech = null
            }
          }
        }
      }
      keepTimerAwake(state)
      checkpoint()
      handler.postDelayed(tick, 1000)
      promise.resolve(state.snapshot().toString())
    } catch (error: Exception) {
      state.sinceMs = null
      promise.reject("workout_start", "Couldn’t start recording. Check Android permissions and try again.", error)
      stopSelf()
    }
    return START_NOT_STICKY
  }

  @Suppress("MissingPermission")
  private fun startLocationUpdates() {
    locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1500L, 2f, this, Looper.getMainLooper())
  }

  override fun onLocationChanged(location: Location) {
    val state = recording ?: return
    val since = state.sinceMs ?: return
    val fixTime = location.elapsedRealtimeNanos / 1_000_000
    if (fixTime < since || SystemClock.elapsedRealtime() - fixTime > 15_000 ||
      !location.hasAccuracy() || location.accuracy > 25f) return
    state.hasFix = true
    val previous = lastFix
    var newLeg = previous == null
    if (previous != null) {
      val seconds = (location.elapsedRealtimeNanos - previous.elapsedRealtimeNanos) / 1e9
      if (seconds <= 0) return
      newLeg = seconds > 30
      if (!newLeg) {
        val delta = previous.distanceTo(location)
        val minimum = max(3f, (previous.accuracy + location.accuracy) * 0.35f)
        if (delta < minimum) return
        val maxSpeed = when (state.kind) { "walk", "hike" -> 4; "run" -> 9; else -> 25 }
        if (delta > maxSpeed * seconds + minimum) return
        state.meters += delta
        state.weightKg?.let { weight ->
          val speed = delta / seconds
          // A stationary Doppler fix can reject GPS scatter that looks like movement.
          if (speed >= 0.4 && (!location.hasSpeed() || location.speed >= 0.3f)) {
            state.activeKcal += estimateActiveKcal(state.kind, weight, seconds)
          }
        }
      }
    }
    if (newLeg) state.ascent.resetLeg()
    if (location.hasAltitude()) {
      val accuracy = when {
        Build.VERSION.SDK_INT < 26 -> 12.0
        location.hasVerticalAccuracy() -> location.verticalAccuracyMeters.toDouble()
        else -> null
      }
      if (accuracy != null) state.ascent.add(location.altitude, accuracy, fixTime)
    }
    state.route.append(location, state.elapsedMs + fixTime - since, newLeg)
    lastFix = location
    val reachedNow = checkGoal(state)
    val km = (state.meters / 1000).toInt()
    if (km > state.spokenKm) {
      state.spokenKm = km
      if (state.voice && !reachedNow) say("Distance: " + km + if (km == 1) " kilometer." else " kilometers.")
      checkpoint()
    }
  }

  override fun onProviderEnabled(provider: String) = Unit
  override fun onProviderDisabled(provider: String) { lastFix = null }
  @Deprecated("Android callback")
  override fun onStatusChanged(provider: String?, status: Int, extras: android.os.Bundle?) = Unit

  @Suppress("DEPRECATION")
  private fun checkGoal(state: Recording): Boolean {
    if (state.reached) return false
    val reached = when (state.goalType) {
      "time" -> state.elapsed() >= state.goalValue * 1000
      "distance" -> state.meters >= state.goalValue
      "calories" -> state.activeKcal >= state.goalValue
      else -> false
    }
    if (!reached) return false
    state.reached = true
    checkpoint()
    releaseTimer()
    val vibrator = getSystemService(Vibrator::class.java)
    if (vibrator?.hasVibrator() == true) {
      if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createOneShot(160, VibrationEffect.DEFAULT_AMPLITUDE))
      else vibrator.vibrate(160)
    }
    if (state.voice) say("Workout goal reached.")
    notifyProgress(state)
    return true
  }

  private fun say(message: String) {
    if (!speechReady) {
      pendingSpeech = message
      return
    }
    speech?.speak(message, TextToSpeech.QUEUE_ADD, null, "fitlens-" + SystemClock.elapsedRealtime())
  }

  private fun keepTimerAwake(state: Recording) {
    if (state.goalType != "time" || state.reached) return
    val remaining = (state.goalValue * 1000).toLong() - state.elapsed()
    if (remaining <= 0) return
    wakeLock = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "FitLens:WorkoutGoal").apply {
        setReferenceCounted(false)
        acquire(remaining + 5000)
      }
  }

  private fun releaseTimer() {
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  internal fun pause(state: Recording) {
    if (state.sinceMs == null) return
    checkGoal(state)
    state.elapsedMs = state.elapsed()
    state.sinceMs = null
    locations.removeUpdates(this)
    lastFix = null
    state.ascent.resetLeg()
    releaseTimer()
    handler.removeCallbacks(tick)
    checkpoint()
    notifyProgress(state)
  }

  internal fun resume(state: Recording) {
    if (state.sinceMs != null || state.finished) return
    if (state.gps) startLocationUpdates()
    state.sinceMs = SystemClock.elapsedRealtime()
    keepTimerAwake(state)
    checkpoint()
    notifyProgress(state)
    handler.postDelayed(tick, 1000)
  }

  internal fun finish() {
    val state = recording ?: return
    checkGoal(state)
    pause(state)
    state.markFinished()
    checkpoint()
    stopSelf()
  }

  private fun checkpoint() {
    lastCheckpoint = SystemClock.elapsedRealtime()
    store(this, recording)
  }

  private fun notification(state: Recording): android.app.Notification {
    val main = Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val open = PendingIntent.getActivity(this, 0, main, PendingIntent.FLAG_IMMUTABLE)
    val detail = when {
      state.sinceMs == null -> "Workout paused"
      state.reached -> "Goal reached · Still recording"
      else -> "Workout in progress"
    }
    return NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentTitle(state.title)
      .setContentText(detail)
      .setContentIntent(open)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .build()
  }

  private fun notifyProgress(state: Recording) {
    getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification(state))
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    releaseTimer()
    locations.removeUpdates(this)
    speech?.shutdown()
    if (instance === this) {
      recording?.let {
        it.elapsedMs = it.elapsed()
        it.sinceMs = null
      }
      checkpoint()
      instance = null
    }
    super.onDestroy()
  }

  companion object {
    private const val CHANNEL = "fitlens_workout_recording"
    private const val NOTIFICATION_ID = 749
    internal var recording: Recording? = null
    internal var instance: LiveActivityService? = null
    internal var pendingStart: Pair<Recording, Promise>? = null

    private fun prefs(context: Context) =
      context.getSharedPreferences("fitlens_live_recording", Context.MODE_PRIVATE)

    internal fun current(context: Context): Recording? {
      recording?.let { return it }
      val raw = prefs(context).getString("recording", null) ?: return null
      return runCatching { Recording.recover(JSONObject(raw)) }.getOrNull().also { recording = it }
    }

    internal fun store(context: Context, state: Recording?) {
      prefs(context).edit().apply {
        if (state == null) remove("recording") else putString("recording", state.snapshot(includeRoute = true).toString())
      }.apply()
    }

    internal fun canUseGps(context: Context) =
      context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED &&
        context.getSystemService(LocationManager::class.java).isProviderEnabled(LocationManager.GPS_PROVIDER)
  }
}
