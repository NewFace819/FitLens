package com.fitlens

import android.graphics.Rect
import android.os.Build
import android.view.View
import android.view.WindowManager
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import kotlin.math.roundToInt

class InsightsKeyboardAnchorManager : SimpleViewManager<InsightsKeyboardAnchor>() {
  override fun getName() = "InsightsKeyboardAnchor"

  override fun createViewInstance(context: ThemedReactContext) = InsightsKeyboardAnchor(context)
}

class InsightsKeyboardAnchor(private val reactContext: ThemedReactContext) : View(reactContext) {
  private val position = IntArray(2)
  private var windowBottom = 0
  private var sentOverlap = 0
  private var lastInsets: WindowInsetsCompat? = null
  private var animating = false

  init {
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
    ViewCompat.setOnApplyWindowInsetsListener(this) { _, insets ->
      lastInsets = insets
      if (!animating) updateOverlap(insets)
      insets
    }
    ViewCompat.setWindowInsetsAnimationCallback(this, object :
      WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
      override fun onPrepare(animation: WindowInsetsAnimationCompat) {
        if (animation.typeMask and WindowInsetsCompat.Type.ime() != 0) animating = true
      }

      override fun onProgress(
        insets: WindowInsetsCompat,
        runningAnimations: MutableList<WindowInsetsAnimationCompat>,
      ): WindowInsetsCompat {
        updateOverlap(insets)
        return insets
      }

      override fun onEnd(animation: WindowInsetsAnimationCompat) {
        if (animation.typeMask and WindowInsetsCompat.Type.ime() == 0) return
        animating = false
        lastInsets?.let(::updateOverlap)
      }
    })
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    ViewCompat.requestApplyInsets(this)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val windowManager = reactContext.currentActivity?.getSystemService(WindowManager::class.java)
      windowBottom = windowManager?.currentWindowMetrics?.bounds?.bottom ?: 0
    }
    if (!animating) lastInsets?.let(::updateOverlap)
  }

  private fun updateOverlap(insets: WindowInsetsCompat) {
    if (!isAttachedToWindow || !reactContext.hasActiveReactInstance()) return
    val ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
    getLocationOnScreen(position)
    val keyboardTop = if (windowBottom > 0) {
      windowBottom - ime
    } else {
      Rect().also(::getWindowVisibleDisplayFrame).bottom
    }
    val overlap = if (ime == 0) 0 else (position[1] + height - keyboardTop).coerceAtLeast(0)
    val dp = PixelUtil.toDIPFromPixel(overlap.toFloat()).roundToInt()
    if (dp == sentOverlap) return
    sentOverlap = dp
    reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("insightsKeyboardOverlap", dp)
  }
}
