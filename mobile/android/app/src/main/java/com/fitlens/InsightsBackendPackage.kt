package com.fitlens

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.uimanager.ViewManager

class InsightsBackendPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(InsightsBackendConfig(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}

private class InsightsBackendConfig(context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {
  override fun getName() = "InsightsBackendConfig"

  override fun getConstants(): Map<String, Any> =
    mapOf("url" to if (BuildConfig.DEBUG) "http://127.0.0.1:8787" else "")
}
