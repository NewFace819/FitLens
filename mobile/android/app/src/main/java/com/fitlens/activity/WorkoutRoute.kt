package com.fitlens.activity

import android.location.Location
import org.json.JSONArray
import kotlin.math.round

internal class WorkoutRoute {
  private data class Point(
    val longitude: Double,
    val latitude: Double,
    val elapsedMs: Long,
    val newLeg: Boolean,
  )

  private var points = ArrayList<Point>()

  fun append(location: Location, elapsedMs: Long, newLeg: Boolean) {
    if (newLeg && points.lastOrNull()?.newLeg == true) {
      // A lone fix before a pause or a GPS gap cannot form a line.
      points.removeAt(points.lastIndex)
    }
    points.add(
      Point(
        round(location.longitude * 1_000_000) / 1_000_000,
        round(location.latitude * 1_000_000) / 1_000_000,
        elapsedMs,
        newLeg,
      ),
    )
    if (points.size >= MAX_POINTS) {
      val previous = points
      points = ArrayList(previous.filterIndexed { index, point ->
        index % 2 == 0 || point.newLeg || previous.getOrNull(index + 1)?.newLeg != false
      }.takeLast(MAX_POINTS - 100))
    }
  }

  fun json(): JSONArray = JSONArray().apply {
    points.forEach { point ->
      put(JSONArray().apply {
        put(point.longitude)
        put(point.latitude)
        put(point.elapsedMs)
        if (point.newLeg) put(true)
      })
    }
  }

  companion object {
    private const val MAX_POINTS = 2400

    fun recover(json: JSONArray?) = WorkoutRoute().apply {
      if (json == null) return@apply
      for (index in 0 until minOf(json.length(), MAX_POINTS)) {
        val point = json.optJSONArray(index) ?: continue
        val longitude = point.optDouble(0)
        val latitude = point.optDouble(1)
        val elapsedMs = point.optLong(2, -1)
        if (longitude in -180.0..180.0 && latitude in -90.0..90.0 && elapsedMs >= 0) {
          points.add(Point(longitude, latitude, elapsedMs, point.optBoolean(3)))
        }
      }
    }
  }
}
