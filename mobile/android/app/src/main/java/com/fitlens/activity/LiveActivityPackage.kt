package com.fitlens.activity

import android.content.Intent
import android.provider.Settings
import android.speech.tts.TextToSpeech
import androidx.core.content.ContextCompat
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import org.json.JSONObject

class LiveActivityPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(LiveActivityModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}

private class LiveActivityModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {
  override fun getName() = "FitLensLiveActivity"

  private fun onMain(promise: Promise, action: () -> Unit) {
    context.runOnUiQueueThread {
      try {
        action()
      } catch (error: Exception) {
        promise.reject("workout", error.message ?: "Workout action failed.", error)
      }
    }
  }

  @ReactMethod
  fun snapshot(promise: Promise) = onMain(promise) {
    promise.resolve(LiveActivityService.current(context)?.snapshot()?.toString())
  }

  @ReactMethod
  fun canUseGps(promise: Promise) = onMain(promise) {
    promise.resolve(LiveActivityService.canUseGps(context))
  }

  @ReactMethod
  fun canSpeak(promise: Promise) = onMain(promise) {
    val engines = context.packageManager.queryIntentServices(Intent(TextToSpeech.Engine.INTENT_ACTION_TTS_SERVICE), 0)
    promise.resolve(engines.isNotEmpty())
  }

  @ReactMethod
  fun start(raw: String, promise: Promise) = onMain(promise) {
    check(LiveActivityService.current(context) == null && LiveActivityService.pendingStart == null) {
      "Finish or discard your current workout first."
    }
    val options = JSONObject(raw)
    val gps = options.getBoolean("gps")
    val kind = options.getString("kind")
    check(kind in setOf("walk", "run", "hike", "cycle")) { "Choose a supported outdoor workout." }
    val goalType = options.getString("goalType")
    val goalValue = options.getDouble("goalValue")
    val weightKg = options.optDouble("weightKg").takeIf { it in 20.0..400.0 }
    check(when (goalType) {
      "open" -> goalValue == 0.0
      "time" -> goalValue in 1.0..86400.0
      "distance" -> gps && goalValue in 1.0..100_000.0
      "calories" -> gps && weightKg != null && goalValue in 5.0..2000.0 && goalValue % 5 == 0.0
      else -> false
    }) { "Choose a valid workout goal." }
    startService(Recording(
      id = options.getString("id"), kind = kind, title = options.getString("title"),
      startedAt = System.currentTimeMillis(), gps = gps, goalType = goalType,
      goalValue = goalValue, voice = options.getBoolean("voice"),
      weightKg = weightKg.takeIf { goalType == "calories" },
    ), promise)
  }

  private fun startService(state: Recording, promise: Promise) {
    check(!state.gps || LiveActivityService.canUseGps(context)) { "Turn on precise location to record distance." }
    check(LiveActivityService.pendingStart == null) { "Workout is already starting." }
    LiveActivityService.pendingStart = state to promise
    try {
      ContextCompat.startForegroundService(context, Intent(context, LiveActivityService::class.java))
    } catch (error: Exception) {
      LiveActivityService.pendingStart = null
      throw error
    }
  }

  @ReactMethod
  fun change(id: String, action: String, promise: Promise) = onMain(promise) {
    val state = LiveActivityService.current(context)
    check(state != null && state.id == id) { "Workout is no longer available." }
    val service = LiveActivityService.instance
    when (action) {
      "pause" -> service?.pause(state)
      "resume" -> {
        check(!state.finished) { "This workout already ended." }
        if (service == null) {
          startService(state, promise)
          return@onMain
        }
        check(!state.gps || LiveActivityService.canUseGps(context)) { "Turn on precise location to resume." }
        service.resume(state)
      }
      "finish" -> {
        if (service != null) service.finish() else {
          if (!state.finished) state.markFinished()
          LiveActivityService.store(context, state)
        }
      }
      "clear" -> {
        check(state.finished) { "End the workout before clearing it." }
        LiveActivityService.recording = null
        LiveActivityService.store(context, null)
        promise.resolve(null)
        return@onMain
      }
      else -> error("Unknown workout action.")
    }
    promise.resolve(state.snapshot().toString())
  }

  @ReactMethod
  fun openMusic(promise: Promise) = onMain(promise) {
    val selector = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MUSIC)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val known = listOf("com.spotify.music", "com.google.android.apps.youtube.music", "com.apple.android.music")
      .mapNotNull { context.packageManager.getLaunchIntentForPackage(it) }
    val target = when {
      selector.selector?.resolveActivity(context.packageManager) != null -> selector
      known.size == 1 -> known.single()
      known.isNotEmpty() -> Intent.createChooser(known.first(), "Open music app")
        .putExtra(Intent.EXTRA_INITIAL_INTENTS, known.drop(1).toTypedArray())
      else -> error("No music app was found on this device.")
    }
    context.startActivity(target.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    promise.resolve(null)
  }

  @ReactMethod
  fun openBluetooth(promise: Promise) = onMain(promise) {
    context.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    promise.resolve(null)
  }
}
