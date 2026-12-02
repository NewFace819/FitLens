package com.fitlens

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.ViewManager

class InsightsDictationPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(InsightsDictationModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
    listOf(InsightsKeyboardAnchorManager())
}

private class InsightsDictationModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context), LifecycleEventListener {
  private var recognizer: SpeechRecognizer? = null
  private var pending: Promise? = null

  init {
    context.addLifecycleEventListener(this)
  }

  override fun getName() = "InsightsDictation"

  private fun available(): Boolean =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      SpeechRecognizer.isOnDeviceRecognitionAvailable(context)

  @ReactMethod
  fun isAvailable(promise: Promise) {
    UiThreadUtil.runOnUiThread { promise.resolve(available()) }
  }

  @ReactMethod
  fun listen(promise: Promise) {
    UiThreadUtil.runOnUiThread {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || !available()) {
        promise.reject("UNAVAILABLE", "On-device speech recognition is unavailable.")
        return@runOnUiThread
      }
      if (recognizer != null) {
        promise.reject("BUSY", "Dictation is already running.")
        return@runOnUiThread
      }
      pending = promise
      try {
        val session = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
        recognizer = session
        session.setRecognitionListener(object : RecognitionListener {
          override fun onReadyForSpeech(params: Bundle?) = Unit
          override fun onBeginningOfSpeech() = Unit
          override fun onBufferReceived(buffer: ByteArray?) = Unit
          override fun onEndOfSpeech() = Unit
          override fun onPartialResults(partialResults: Bundle?) = Unit
          override fun onEvent(eventType: Int, params: Bundle?) = Unit

          override fun onRmsChanged(rmsdB: Float) {
            if (recognizer === session && context.hasActiveReactInstance()) {
              context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit("insightsDictationLevel", rmsdB.toDouble())
            }
          }

          override fun onResults(results: Bundle?) {
            if (recognizer !== session) return
            val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
            finish()?.resolve(text)
          }

          override fun onError(error: Int) {
            if (recognizer !== session) return
            val result = finish()
            if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
              result?.resolve(null)
            } else {
              result?.reject("DICTATION_ERROR", "On-device speech recognition failed ($error).")
            }
          }
        })
        session.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        })
      } catch (error: RuntimeException) {
        finish()?.reject("DICTATION_ERROR", error)
      }
    }
  }

  @ReactMethod
  fun stop() {
    UiThreadUtil.runOnUiThread { recognizer?.stopListening() }
  }

  @ReactMethod
  fun cancel() {
    UiThreadUtil.runOnUiThread { finish()?.resolve(null) }
  }

  private fun finish(): Promise? {
    val session = recognizer
    val result = pending
    recognizer = null
    pending = null
    session?.destroy()
    return result
  }

  override fun onHostResume() = Unit
  override fun onHostPause() = cancel()
  override fun onHostDestroy() = cancel()

  override fun invalidate() {
    context.removeLifecycleEventListener(this)
    cancel()
    super.invalidate()
  }
}
