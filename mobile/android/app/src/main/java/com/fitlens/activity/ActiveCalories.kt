package com.fitlens.activity

/**
 * Estimates energy above rest for intervals with accepted GPS movement.
 * Representative METs from https://pacompendium.com/adult-compendium/:
 * moderate walking (17190), general jogging (12020), normal hiking
 * (17082), and leisure cycling under 10 mph (01010).
 * One MET is approximately 1 kcal/kg/hour.
 */
internal fun estimateActiveKcal(kind: String, weightKg: Double, movingSeconds: Double): Double {
  val mets = when (kind) {
    "walk" -> 3.8
    "run" -> 7.5
    "hike" -> 5.3
    "cycle" -> 4.0
    else -> return 0.0
  }
  return (mets - 1) * weightKg * movingSeconds / 3600
}
