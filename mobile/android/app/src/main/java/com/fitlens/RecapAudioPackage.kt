package com.fitlens

import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

/**
 * Lightweight offline background music player for Yearly Recap.
 * Plays bundled CC-BY 4.0 track res/raw/recap_bgm.mp3 ("Carefree" by Kevin MacLeod, incompetech.com)
 * with smooth fade-in / fade-out and automatic pause when backgrounded.
 */
class RecapAudioPackage : ReactPackage {
  @Suppress("DEPRECATION")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(RecapAudioModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}

class RecapAudioModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), LifecycleEventListener {

  private val mainHandler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var active = false
  private var muted = false
  private var fadeRunnable: Runnable? = null

  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun getName(): String = "FitLensRecapAudio"

  @ReactMethod
  fun play() {
    mainHandler.post {
      cancelFade()
      active = true
      try {
        val existing = player
        if (existing != null) {
          if (!existing.isPlaying) {
            existing.start()
          }
          val target = if (muted) 0f else TARGET_VOLUME
          existing.setVolume(target, target)
          return@post
        }
        val created = MediaPlayer.create(reactContext, R.raw.recap_bgm) ?: return@post
        created.isLooping = true
        created.setVolume(0f, 0f)
        created.start()
        player = created
        if (!muted) {
          fadeVolume(created, 0f, TARGET_VOLUME, 700L, null)
        }
      } catch (_: Throwable) {
        releasePlayer()
      }
    }
  }

  @ReactMethod
  fun setMuted(nextMuted: Boolean) {
    mainHandler.post {
      muted = nextMuted
      cancelFade()
      val current = player ?: return@post
      try {
        val target = if (muted) 0f else TARGET_VOLUME
        current.setVolume(target, target)
      } catch (_: Throwable) {
        // Ignore if player already released
      }
    }
  }

  @ReactMethod
  fun stop() {
    mainHandler.post {
      active = false
      cancelFade()
      val current = player ?: return@post
      if (muted) {
        releasePlayer()
        return@post
      }
      fadeVolume(current, TARGET_VOLUME, 0f, 280L) {
        releasePlayer()
      }
    }
  }

  override fun onHostPause() {
    mainHandler.post {
      try {
        if (player?.isPlaying == true) {
          player?.pause()
        }
      } catch (_: Throwable) {
        // Ignore
      }
    }
  }

  override fun onHostResume() {
    mainHandler.post {
      try {
        if (active && player != null && player?.isPlaying == false) {
          val vol = if (muted) 0f else TARGET_VOLUME
          player?.setVolume(vol, vol)
          player?.start()
        }
      } catch (_: Throwable) {
        // Ignore
      }
    }
  }

  override fun onHostDestroy() {
    mainHandler.post {
      active = false
      cancelFade()
      releasePlayer()
    }
  }

  private fun fadeVolume(
    mp: MediaPlayer,
    from: Float,
    to: Float,
    durationMs: Long,
    onDone: (() -> Unit)?,
  ) {
    val steps = 14
    val stepDelay = (durationMs / steps).coerceAtLeast(16L)
    var step = 0
    val runnable = object : Runnable {
      override fun run() {
        if (player !== mp) return
        step++
        val t = (step.toFloat() / steps.toFloat()).coerceIn(0f, 1f)
        val vol = from + (to - from) * t
        try {
          mp.setVolume(vol, vol)
        } catch (_: Throwable) {
          return
        }
        if (step < steps) {
          mainHandler.postDelayed(this, stepDelay)
        } else {
          fadeRunnable = null
          onDone?.invoke()
        }
      }
    }
    fadeRunnable = runnable
    mainHandler.post(runnable)
  }

  private fun cancelFade() {
    fadeRunnable?.let { mainHandler.removeCallbacks(it) }
    fadeRunnable = null
  }

  private fun releasePlayer() {
    try {
      player?.stop()
    } catch (_: Throwable) {
      // Ignore
    }
    try {
      player?.release()
    } catch (_: Throwable) {
      // Ignore
    }
    player = null
  }

  companion object {
    private const val TARGET_VOLUME = 0.42f
  }
}
