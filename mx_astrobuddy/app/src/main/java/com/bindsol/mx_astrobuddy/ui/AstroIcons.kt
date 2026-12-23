package com.bindsol.mx_astrobuddy.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

/**
 * Lightweight, crisp Compose vector icons (no heavy material-icons-extended dependency).
 */
object AstroIcons {

    val Menu: ImageVector by lazy {
        strokeIcon("Menu") {
            moveTo(4f, 7f); lineTo(20f, 7f)
            moveTo(4f, 12f); lineTo(20f, 12f)
            moveTo(4f, 17f); lineTo(15f, 17f)
        }
    }

    val Kundali: ImageVector by lazy {
        strokeIcon("Kundali") {
            // Outer square + inner North Indian diamond
            moveTo(4f, 4f); lineTo(20f, 4f); lineTo(20f, 20f); lineTo(4f, 20f); close()
            moveTo(12f, 4f); lineTo(20f, 12f); lineTo(12f, 20f); lineTo(4f, 12f); close()
            moveTo(12f, 11.2f); lineTo(12.8f, 12f); lineTo(12f, 12.8f); lineTo(11.2f, 12f); close()
        }
    }

    val Guru: ImageVector by lazy {
        strokeIcon("Guru") {
            // Sun / compass spark representing Panchang & Muhurat timing
            moveTo(12f, 3f); lineTo(12f, 5.5f)
            moveTo(12f, 18.5f); lineTo(12f, 21f)
            moveTo(3f, 12f); lineTo(5.5f, 12f)
            moveTo(18.5f, 12f); lineTo(21f, 12f)
            moveTo(5.6f, 5.6f); lineTo(7.4f, 7.4f)
            moveTo(16.6f, 16.6f); lineTo(18.4f, 18.4f)
            moveTo(18.4f, 5.6f); lineTo(16.6f, 7.4f)
            moveTo(7.4f, 16.6f); lineTo(5.6f, 18.4f)
            moveTo(16f, 12f)
            arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 8f, 12f)
            arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 16f, 12f)
        }
    }

    val Match: ImageVector by lazy {
        strokeIcon("Match") {
            // Interlocking dual rings symbolizing Purush & Prakriti harmony
            moveTo(14.5f, 12f)
            arcTo(5f, 5f, 0f, isMoreThanHalf = true, isPositiveArc = true, 4.5f, 12f)
            arcTo(5f, 5f, 0f, isMoreThanHalf = true, isPositiveArc = true, 14.5f, 12f)
            moveTo(19.5f, 12f)
            arcTo(5f, 5f, 0f, isMoreThanHalf = true, isPositiveArc = true, 9.5f, 12f)
            arcTo(5f, 5f, 0f, isMoreThanHalf = true, isPositiveArc = true, 19.5f, 12f)
        }
    }

    val Backtest: ImageVector by lazy {
        strokeIcon("Backtest") {
            // Axes + rising analytics line
            moveTo(4f, 5f); lineTo(4f, 19f); lineTo(20f, 19f)
            moveTo(7f, 15f); lineTo(11f, 11f); lineTo(14f, 13.5f); lineTo(19f, 7.5f)
            moveTo(16f, 7.5f); lineTo(19f, 7.5f); lineTo(19f, 10.5f)
        }
    }

    val Library: ImageVector by lazy {
        strokeIcon("Library") {
            // Open classical scripture book
            moveTo(4f, 6f)
            lineTo(10f, 6f)
            quadTo(12f, 6f, 12f, 8f)
            lineTo(12f, 19f)
            quadTo(10f, 18f, 4f, 18f)
            close()
            moveTo(20f, 6f)
            lineTo(14f, 6f)
            quadTo(12f, 6f, 12f, 8f)
            lineTo(12f, 19f)
            quadTo(14f, 18f, 20f, 18f)
            close()
        }
    }

    val Print: ImageVector by lazy {
        strokeIcon("Print") {
            moveTo(7f, 8f); lineTo(7f, 4f); lineTo(17f, 4f); lineTo(17f, 8f)
            moveTo(6f, 16f); lineTo(4f, 16f); lineTo(4f, 10f)
            quadTo(4f, 8f, 6f, 8f); lineTo(18f, 8f)
            quadTo(20f, 8f, 20f, 10f); lineTo(20f, 16f); lineTo(18f, 16f)
            moveTo(7f, 13f); lineTo(17f, 13f); lineTo(17f, 20f); lineTo(7f, 20f); close()
        }
    }

    val Refresh: ImageVector by lazy {
        strokeIcon("Refresh") {
            moveTo(20f, 12f)
            arcTo(8f, 8f, 0f, isMoreThanHalf = true, isPositiveArc = true, 17.6f, 6.3f)
            moveTo(20f, 4f); lineTo(20f, 8f); lineTo(16f, 8f)
        }
    }

    val Info: ImageVector by lazy {
        strokeIcon("Info") {
            moveTo(21f, 12f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = true, isPositiveArc = true, 3f, 12f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = true, isPositiveArc = true, 21f, 12f)
            moveTo(12f, 11f); lineTo(12f, 16f)
            moveTo(12f, 7.8f); lineTo(12f, 8.2f)
        }
    }

    val ArrowBack: ImageVector by lazy {
        strokeIcon("ArrowBack") {
            moveTo(19f, 12f); lineTo(5f, 12f)
            moveTo(11f, 6f); lineTo(5f, 12f); lineTo(11f, 18f)
        }
    }

    val ArrowForward: ImageVector by lazy {
        strokeIcon("ArrowForward") {
            moveTo(5f, 12f); lineTo(19f, 12f)
            moveTo(13f, 6f); lineTo(19f, 12f); lineTo(13f, 18f)
        }
    }

    val ChevronLeft: ImageVector by lazy {
        strokeIcon("ChevronLeft") {
            moveTo(15f, 6f); lineTo(9f, 12f); lineTo(15f, 18f)
        }
    }

    val ChevronRight: ImageVector by lazy {
        strokeIcon("ChevronRight") {
            moveTo(9f, 6f); lineTo(15f, 12f); lineTo(9f, 18f)
        }
    }

    val Home: ImageVector by lazy {
        strokeIcon("Home") {
            moveTo(3.5f, 10.5f); lineTo(12f, 3.5f); lineTo(20.5f, 10.5f)
            moveTo(5.5f, 9.5f); lineTo(5.5f, 20f); lineTo(18.5f, 20f); lineTo(18.5f, 9.5f)
            moveTo(9.5f, 20f); lineTo(9.5f, 14f); lineTo(14.5f, 14f); lineTo(14.5f, 20f)
        }
    }

    val Edit: ImageVector by lazy {
        strokeIcon("Edit") {
            moveTo(4f, 20f); lineTo(8f, 19f); lineTo(19f, 8f); lineTo(16f, 5f); lineTo(5f, 16f); close()
            moveTo(14f, 7f); lineTo(17f, 10f)
        }
    }

    val Calendar: ImageVector by lazy {
        strokeIcon("Calendar") {
            moveTo(4f, 6f); lineTo(20f, 6f); lineTo(20f, 20f); lineTo(4f, 20f); close()
            moveTo(4f, 10.5f); lineTo(20f, 10.5f)
            moveTo(8f, 3.5f); lineTo(8f, 6.5f)
            moveTo(16f, 3.5f); lineTo(16f, 6.5f)
        }
    }

    val Clock: ImageVector by lazy {
        strokeIcon("Clock") {
            moveTo(21f, 12f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = true, isPositiveArc = true, 3f, 12f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = true, isPositiveArc = true, 21f, 12f)
            moveTo(12f, 7f); lineTo(12f, 12f); lineTo(15.5f, 14f)
        }
    }

    val Location: ImageVector by lazy {
        strokeIcon("Location") {
            moveTo(12f, 21f)
            curveTo(12f, 21f, 5.5f, 14.8f, 5.5f, 9.8f)
            arcTo(6.5f, 6.5f, 0f, isMoreThanHalf = false, isPositiveArc = true, 18.5f, 9.8f)
            curveTo(18.5f, 14.8f, 12f, 21f, 12f, 21f)
            moveTo(14.5f, 9.8f)
            arcTo(2.5f, 2.5f, 0f, isMoreThanHalf = true, isPositiveArc = true, 9.5f, 9.8f)
            arcTo(2.5f, 2.5f, 0f, isMoreThanHalf = true, isPositiveArc = true, 14.5f, 9.8f)
        }
    }

    val User: ImageVector by lazy {
        strokeIcon("User") {
            moveTo(16f, 8f)
            arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 8f, 8f)
            arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 16f, 8f)
            moveTo(4.5f, 20f)
            curveTo(4.5f, 16f, 7.8f, 14f, 12f, 14f)
            curveTo(16.2f, 14f, 19.5f, 16f, 19.5f, 20f)
        }
    }

    val Spark: ImageVector by lazy {
        strokeIcon("Spark") {
            moveTo(12f, 3f); lineTo(14.2f, 9.8f); lineTo(21f, 12f); lineTo(14.2f, 14.2f)
            lineTo(12f, 21f); lineTo(9.8f, 14.2f); lineTo(3f, 12f); lineTo(9.8f, 9.8f); close()
        }
    }

    val Shield: ImageVector by lazy {
        strokeIcon("Shield") {
            moveTo(12f, 3f); lineTo(19f, 6f); lineTo(19f, 11.5f)
            curveTo(19f, 16f, 16f, 19.2f, 12f, 21f)
            curveTo(8f, 19.2f, 5f, 16f, 5f, 11.5f)
            lineTo(5f, 6f); close()
            moveTo(9f, 12f); lineTo(11.2f, 14.2f); lineTo(15.2f, 10f)
        }
    }

    private fun strokeIcon(
        name: String,
        block: androidx.compose.ui.graphics.vector.PathBuilder.() -> Unit,
    ): ImageVector =
        ImageVector.Builder(
            name = name,
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).apply {
            path(
                fill = null,
                stroke = SolidColor(Color.Black),
                strokeLineWidth = 1.9f,
                strokeLineCap = StrokeCap.Round,
                strokeLineJoin = StrokeJoin.Round,
                pathBuilder = block,
            )
        }.build()
}
