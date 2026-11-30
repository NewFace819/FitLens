package com.fitlens.checkin

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import com.fitlens.R
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max
import kotlin.math.min

internal data class CheckInShareData(
  val title: String,
  val dateLabel: String,
  val durationMin: Int,
  val setCount: Int,
  val exerciseCount: Int,
  val rpe: Int,
  val effortName: String,
  val effortColor: String,
  val headline: String,
  val photoUri: String?,
)

/**
 * Renders a 1080x1350 (4:5) FitLens-branded Check-in share card PNG
 * suitable for Facebook Feed / Stories and Android Share Sheet.
 */
internal object CheckInShareCardRenderer {
  private const val WIDTH = 1080
  private const val HEIGHT = 1350
  private const val PAD = 64f

  private val COLOR_BG = Color.parseColor("#F4F2EA")
  private val COLOR_SURFACE = Color.parseColor("#FFFFFF")
  private val COLOR_SAGE = Color.parseColor("#E5EDDF")
  private val COLOR_LINE = Color.parseColor("#DCE3D2")
  private val COLOR_INK = Color.parseColor("#27362D")
  private val COLOR_ACCENT = Color.parseColor("#365B48")
  private val COLOR_MUTED = Color.parseColor("#6E7C72")

  fun renderToFile(context: Context, data: CheckInShareData, outFile: File) {
    val bitmap = Bitmap.createBitmap(WIDTH, HEIGHT, Bitmap.Config.ARGB_8888)
    val logo = BitmapFactory.decodeResource(context.resources, R.drawable.launch_logo)
    val photo = loadPhoto(data.photoUri)
    try {
      val canvas = Canvas(bitmap)
      drawBackground(canvas)
      drawHeader(canvas, logo, data.dateLabel)
      drawHero(canvas, logo, photo, data.headline)
      drawSummary(canvas, data)
      drawStats(canvas, data)
      drawFooter(canvas, logo)

      outFile.parentFile?.mkdirs()
      FileOutputStream(outFile).use { out ->
        bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)
      }
    } finally {
      photo?.recycle()
      logo?.recycle()
      bitmap.recycle()
    }
  }

  private fun drawBackground(canvas: Canvas) {
    canvas.drawColor(COLOR_BG)
  }

  private fun drawHeader(canvas: Canvas, logo: Bitmap?, dateLabel: String) {
    val top = 64f
    val logoSize = 84f
    if (logo != null) {
      drawRoundedBitmap(canvas, logo, RectF(PAD, top, PAD + logoSize, top + logoSize), 22f)
    }

    val brandPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_INK
      textSize = 52f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    val brandX = PAD + logoSize + 22f
    val brandY = top + 58f
    canvas.drawText("FitLens", brandX, brandY, brandPaint)

    val dotPaint = Paint(brandPaint).apply { color = COLOR_ACCENT }
    canvas.drawText(".", brandX + brandPaint.measureText("FitLens"), brandY, dotPaint)

    if (dateLabel.isNotBlank()) {
      val pillTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = COLOR_ACCENT
        textSize = 28f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
      }
      val textW = pillTextPaint.measureText(dateLabel)
      val pillW = textW + 48f
      val pillH = 56f
      val pillLeft = WIDTH - PAD - pillW
      val pillTop = top + (logoSize - pillH) / 2f
      val pillRect = RectF(pillLeft, pillTop, pillLeft + pillW, pillTop + pillH)
      val pillBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_SAGE }
      canvas.drawRoundRect(pillRect, 999f, 999f, pillBg)
      canvas.drawText(dateLabel, pillLeft + 24f, pillTop + 38f, pillTextPaint)
    }
  }

  private fun drawHero(canvas: Canvas, logo: Bitmap?, photo: Bitmap?, headline: String) {
    val heroRect = RectF(PAD, 188f, WIDTH - PAD, 888f)
    val heroRadius = 44f

    if (photo != null) {
      drawCenterCroppedPhoto(canvas, photo, heroRect, heroRadius)

      // Subtle bottom scrim so watermark stays crisp on bright photos
      val scrimPath = Path().apply { addRoundRect(heroRect, heroRadius, heroRadius, Path.Direction.CW) }
      canvas.save()
      canvas.clipPath(scrimPath)
      val scrimPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        shader = LinearGradient(
          0f,
          heroRect.bottom - 180f,
          0f,
          heroRect.bottom,
          Color.TRANSPARENT,
          Color.parseColor("#9918261F"),
          Shader.TileMode.CLAMP,
        )
      }
      canvas.drawRect(heroRect.left, heroRect.bottom - 180f, heroRect.right, heroRect.bottom, scrimPaint)
      canvas.restore()

      // FitLens watermark badge in bottom-right corner of the photo
      val wmTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 28f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
      }
      val wmLogoSize = 40f
      val wmTextW = wmTextPaint.measureText("FitLens")
      val wmW = 20f + wmLogoSize + 14f + wmTextW + 24f
      val wmH = 64f
      val wmRect = RectF(
        heroRect.right - 28f - wmW,
        heroRect.bottom - 28f - wmH,
        heroRect.right - 28f,
        heroRect.bottom - 28f,
      )
      val wmBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#D91E3328") }
      canvas.drawRoundRect(wmRect, 999f, 999f, wmBg)
      if (logo != null) {
        val logoTop = wmRect.top + (wmH - wmLogoSize) / 2f
        drawRoundedBitmap(canvas, logo, RectF(wmRect.left + 16f, logoTop, wmRect.left + 16f + wmLogoSize, logoTop + wmLogoSize), 12f)
      }
      canvas.drawText("FitLens", wmRect.left + 16f + wmLogoSize + 14f, wmRect.top + 42f, wmTextPaint)
    } else {
      val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_SAGE }
      val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = COLOR_LINE
        style = Paint.Style.STROKE
        strokeWidth = 3f
      }
      canvas.drawRoundRect(heroRect, heroRadius, heroRadius, bgPaint)
      canvas.drawRoundRect(heroRect, heroRadius, heroRadius, borderPaint)

      val badgeText = "CHECK-IN COMPLETE"
      val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = COLOR_ACCENT
        textSize = 24f
        letterSpacing = 0.14f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        textAlign = Paint.Align.CENTER
      }
      canvas.drawText(badgeText, heroRect.centerX(), heroRect.top + 112f, badgePaint)

      if (logo != null) {
        val mascotSize = 264f
        val left = heroRect.centerX() - mascotSize / 2f
        val top = heroRect.top + 160f
        drawRoundedBitmap(canvas, logo, RectF(left, top, left + mascotSize, top + mascotSize), 64f)
      }

      val headPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = COLOR_INK
        textSize = 52f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        textAlign = Paint.Align.CENTER
      }
      canvas.drawText(ellipsize(headline, headPaint, heroRect.width() - 96f), heroRect.centerX(), heroRect.bottom - 128f, headPaint)

      val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = COLOR_MUTED
        textSize = 28f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
        textAlign = Paint.Align.CENTER
      }
      canvas.drawText("Every session tells a story.", heroRect.centerX(), heroRect.bottom - 72f, subPaint)
    }
  }

  private fun drawSummary(canvas: Canvas, data: CheckInShareData) {
    val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_INK
      textSize = 50f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    val effortText = "${data.effortName} · ${data.rpe}/10"
    val effortPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_INK
      textSize = 26f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    val dotSize = 18f
    val pillW = 24f + dotSize + 14f + effortPaint.measureText(effortText) + 26f
    val pillH = 54f
    val maxTitleW = WIDTH - PAD * 2f - pillW - 24f
    val titleText = ellipsize(data.title, titlePaint, max(260f, maxTitleW))

    val rowY = 978f
    canvas.drawText(titleText, PAD, rowY, titlePaint)

    val pillRect = RectF(WIDTH - PAD - pillW, rowY - 44f, WIDTH - PAD, rowY - 44f + pillH)
    val pillBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_SURFACE }
    val pillStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_LINE
      style = Paint.Style.STROKE
      strokeWidth = 2.5f
    }
    canvas.drawRoundRect(pillRect, 999f, 999f, pillBg)
    canvas.drawRoundRect(pillRect, 999f, 999f, pillStroke)

    val effortDotColor = try {
      Color.parseColor(data.effortColor)
    } catch (_: Throwable) {
      COLOR_ACCENT
    }
    val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = effortDotColor }
    canvas.drawCircle(pillRect.left + 24f + dotSize / 2f, pillRect.centerY(), dotSize / 2f, dotPaint)
    canvas.drawText(effortText, pillRect.left + 24f + dotSize + 14f, pillRect.centerY() + 9f, effortPaint)
  }

  private fun drawStats(canvas: Canvas, data: CheckInShareData) {
    val gap = 22f
    val cardW = (WIDTH - PAD * 2f - gap * 2f) / 3f
    val top = 1044f
    val height = 166f

    val items = listOf(
      Triple("TIME", "${max(1, data.durationMin)}", "min"),
      Triple("SETS", "${data.setCount}", "sets"),
      Triple("EXERCISES", "${data.exerciseCount}", ""),
    )

    val cardBg = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_SURFACE }
    val cardStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_LINE
      style = Paint.Style.STROKE
      strokeWidth = 2.5f
    }
    val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_MUTED
      textSize = 22f
      letterSpacing = 0.12f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    val valuePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_INK
      textSize = 52f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    val unitPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_MUTED
      textSize = 26f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }

    items.forEachIndexed { index, (label, value, unit) ->
      val left = PAD + index * (cardW + gap)
      val rect = RectF(left, top, left + cardW, top + height)
      canvas.drawRoundRect(rect, 28f, 28f, cardBg)
      canvas.drawRoundRect(rect, 28f, 28f, cardStroke)

      canvas.drawText(label, left + 28f, top + 54f, labelPaint)
      canvas.drawText(value, left + 28f, top + 124f, valuePaint)
      if (unit.isNotEmpty()) {
        val valueW = valuePaint.measureText(value)
        canvas.drawText(unit, left + 28f + valueW + 10f, top + 122f, unitPaint)
      }
    }
  }

  private fun drawFooter(canvas: Canvas, logo: Bitmap?) {
    val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_LINE
      strokeWidth = 2f
    }
    canvas.drawLine(PAD, 1246f, WIDTH - PAD, 1246f, linePaint)

    val footerText = "Tracked with FitLens"
    val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = COLOR_MUTED
      textSize = 26f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
    }
    val iconSize = 36f
    val totalW = (if (logo != null) iconSize + 14f else 0f) + textPaint.measureText(footerText)
    val startX = (WIDTH - totalW) / 2f
    val centerY = 1296f
    if (logo != null) {
      drawRoundedBitmap(
        canvas,
        logo,
        RectF(startX, centerY - iconSize / 2f, startX + iconSize, centerY + iconSize / 2f),
        10f,
      )
      canvas.drawText(footerText, startX + iconSize + 14f, centerY + 9f, textPaint)
    } else {
      canvas.drawText(footerText, startX, centerY + 9f, textPaint)
    }
  }

  private fun drawRoundedBitmap(canvas: Canvas, bitmap: Bitmap, dst: RectF, radius: Float) {
    val path = Path().apply { addRoundRect(dst, radius, radius, Path.Direction.CW) }
    canvas.save()
    canvas.clipPath(path)
    canvas.drawBitmap(bitmap, null, dst, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
    canvas.restore()
  }

  private fun drawCenterCroppedPhoto(canvas: Canvas, photo: Bitmap, dst: RectF, radius: Float) {
    val srcRatio = photo.width.toFloat() / max(1, photo.height).toFloat()
    val dstRatio = dst.width() / dst.height()
    val srcRect = if (srcRatio > dstRatio) {
      val cropW = (photo.height * dstRatio).toInt()
      val left = (photo.width - cropW) / 2
      Rect(left, 0, left + cropW, photo.height)
    } else {
      val cropH = (photo.width / dstRatio).toInt()
      val top = (photo.height - cropH) / 2
      Rect(0, top, photo.width, top + cropH)
    }
    val path = Path().apply { addRoundRect(dst, radius, radius, Path.Direction.CW) }
    canvas.save()
    canvas.clipPath(path)
    canvas.drawBitmap(photo, srcRect, dst, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
    canvas.restore()
  }

  private fun loadPhoto(photoUri: String?): Bitmap? {
    if (photoUri.isNullOrBlank()) return null
    val path = if (photoUri.startsWith("file://")) Uri.parse(photoUri).path else photoUri
    if (path.isNullOrBlank()) return null
    val file = File(path)
    if (!file.exists() || !file.canRead()) return null
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.absolutePath, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    var longest = max(bounds.outWidth, bounds.outHeight)
    while (longest / 2 >= 1400) {
      sample *= 2
      longest /= 2
    }
    return BitmapFactory.decodeFile(file.absolutePath, BitmapFactory.Options().apply { inSampleSize = sample })
  }

  private fun ellipsize(text: String, paint: Paint, maxWidth: Float): String {
    if (paint.measureText(text) <= maxWidth) return text
    val ellipsis = "…"
    var end = min(text.length, 60)
    while (end > 1 && paint.measureText(text.substring(0, end) + ellipsis) > maxWidth) {
      end--
    }
    return text.substring(0, end).trimEnd() + ellipsis
  }
}
