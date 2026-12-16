$ErrorActionPreference = "SilentlyContinue"
$s = "457XHI9LSORCWKFE"
$outDir = "e:\FitLens\promo-video\public\clips"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function Record-Clip($name, $seconds, [scriptblock]$actions) {
  $remote = "/sdcard/fl_$name.mp4"
  $local = Join-Path $outDir "$name.mp4"
  Write-Output "Recording $name ($seconds s)..."
  $proc = Start-Process -FilePath "adb" -ArgumentList "-s $s shell screenrecord --bit-rate 8000000 --time-limit $seconds $remote" -PassThru -NoNewWindow
  Start-Sleep -Milliseconds 600
  & $actions
  $proc.WaitForExit()
  Start-Sleep -Milliseconds 600
  adb -s $s pull $remote $local | Out-Null
  adb -s $s shell rm $remote | Out-Null
  if (Test-Path $local) {
    $kb = [math]::Round((Get-Item $local).Length / 1KB, 1)
    Write-Output "Saved $name.mp4 ($kb KB)"
  }
}

# Launch FitLens and go to Home tab
adb -s $s shell am start -n com.fitlens/.MainActivity | Out-Null
Start-Sleep -Seconds 2
adb -s $s shell input tap 218 2510
Start-Sleep -Seconds 1

# 1. Home slow scroll (mascot -> week -> steps -> log activity)
Record-Clip "clip_01_home" 9 {
  Start-Sleep -Milliseconds 900
  adb -s $s shell input swipe 600 1850 600 900 2200
  Start-Sleep -Milliseconds 1200
  adb -s $s shell input swipe 600 950 600 1850 2200
  Start-Sleep -Milliseconds 800
}

# 2. Plan slow scroll (Muscle Heatmap -> sessions -> rest days -> Workout Library)
adb -s $s shell input tap 480 2510
Start-Sleep -Seconds 2
Record-Clip "clip_02_plan" 11 {
  Start-Sleep -Milliseconds 1200
  adb -s $s shell input swipe 600 1900 600 800 2400
  Start-Sleep -Milliseconds 900
  adb -s $s shell input swipe 600 1900 600 800 2400
  Start-Sleep -Milliseconds 1000
}

# 3. Workout Library slow scroll (open from bottom of Plan)
adb -s $s shell input tap 610 2058
Start-Sleep -Seconds 2
Record-Clip "clip_03_library" 9 {
  Start-Sleep -Milliseconds 900
  adb -s $s shell input swipe 600 1900 600 850 2200
  Start-Sleep -Milliseconds 900
  adb -s $s shell input swipe 600 1900 600 850 2200
  Start-Sleep -Milliseconds 800
}
adb -s $s shell input keyevent 4
Start-Sleep -Seconds 1

# 4. Active Workout + Camera Practice
adb -s $s shell input tap 218 2510
Start-Sleep -Seconds 1
adb -s $s shell input tap 610 2200
Start-Sleep -Seconds 2
Record-Clip "clip_04_workout" 8 {
  Start-Sleep -Milliseconds 2500
  adb -s $s shell input swipe 600 1600 600 1100 1800
  Start-Sleep -Milliseconds 1500
}
adb -s $s shell input keyevent 4
Start-Sleep -Seconds 1

# Scroll Home down to open Camera Practice
adb -s $s shell input swipe 600 1850 600 650 500
Start-Sleep -Seconds 1
adb -s $s shell input tap 604 1935
Start-Sleep -Seconds 2
Record-Clip "clip_04b_camera" 8 {
  Start-Sleep -Milliseconds 1000
  adb -s $s shell input swipe 600 1900 600 950 2400
  Start-Sleep -Milliseconds 1200
}
adb -s $s shell input keyevent 4
Start-Sleep -Seconds 1

# 5. Outdoor Workouts slow scroll
adb -s $s shell input tap 189 1935
Start-Sleep -Seconds 2
Record-Clip "clip_05_outdoor" 8 {
  Start-Sleep -Milliseconds 1000
  adb -s $s shell input swipe 600 1900 600 1000 2200
  Start-Sleep -Milliseconds 1000
  adb -s $s shell input swipe 600 1050 600 1900 2000
}
adb -s $s shell input keyevent 4
Start-Sleep -Seconds 1

# 5b. Steps screen slow scroll
adb -s $s shell input swipe 600 700 600 1900 400
Start-Sleep -Seconds 1
adb -s $s shell input tap 354 1890
Start-Sleep -Seconds 2
Record-Clip "clip_05b_steps" 8 {
  Start-Sleep -Milliseconds 1200
  adb -s $s shell input swipe 600 1850 600 1050 2200
  Start-Sleep -Milliseconds 1200
}
adb -s $s shell input keyevent 4
Start-Sleep -Seconds 1

# 6. History + Insights slow scroll
adb -s $s shell input tap 740 2510
Start-Sleep -Seconds 2
Record-Clip "clip_06_history" 8 {
  Start-Sleep -Milliseconds 1000
  adb -s $s shell input swipe 600 1900 600 1000 2400
  Start-Sleep -Milliseconds 1000
}

adb -s $s shell input tap 1000 2510
Start-Sleep -Seconds 2
Record-Clip "clip_06b_insights" 9 {
  Start-Sleep -Milliseconds 1200
  adb -s $s shell input swipe 600 1900 600 1000 2400
  Start-Sleep -Milliseconds 1000
  adb -s $s shell input swipe 600 1050 600 1900 2000
}

# Return to Home cleanly
adb -s $s shell input tap 218 2510
Write-Output "ALL CLIPS RECORDED!"
