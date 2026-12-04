package com.fitlens

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          add(com.fitlens.healthconnect.FitLensHealthConnectPackage())
          add(com.fitlens.camera.PoseCameraPackage())
          add(com.fitlens.checkin.CheckInPhotoPackage())
          add(InsightsDictationPackage())
          add(InsightsBackendPackage())
          add(RecapAudioPackage())
          add(com.fitlens.activity.LiveActivityPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
