package com.fitlens.activity

/** Estimates total ascent from consecutive altitude fixes in accepted GPS segments. */
internal class WorkoutAscent(initialMeters: Double? = null) {
  private val altitudes = ArrayDeque<Double>(3)
  private var lastFixMs: Long? = null
  private var turningPoint: Double? = null
  private var climbing = false

  var meters: Double? = initialMeters
    private set

  fun add(altitude: Double, accuracy: Double, fixMs: Long) {
    if (!altitude.isFinite() || accuracy !in 0.0..15.0) return
    lastFixMs?.let {
      if (fixMs <= it) return
      if (fixMs - it > 30_000) resetLeg()
    }
    lastFixMs = fixMs

    if (altitudes.size == 3) altitudes.removeFirst()
    altitudes.addLast(altitude)
    if (altitudes.size < 3) return
    val filtered = altitudes.sorted()[1]
    val threshold = (accuracy * 0.7).coerceIn(4.0, 10.0)
    val previous = turningPoint ?: filtered
    val change = filtered - previous
    val total = meters ?: 0.0

    if (climbing) {
      if (change > 0.0) {
        meters = total + change
        turningPoint = filtered
      } else if (change <= -threshold) {
        climbing = false
        turningPoint = filtered
      }
    } else if (change >= threshold) {
      meters = total + change
      climbing = true
      turningPoint = filtered
    } else {
      turningPoint = minOf(previous, filtered)
    }
    if (meters == null) meters = 0.0
  }

  fun resetLeg() {
    altitudes.clear()
    lastFixMs = null
    turningPoint = null
    climbing = false
  }
}
