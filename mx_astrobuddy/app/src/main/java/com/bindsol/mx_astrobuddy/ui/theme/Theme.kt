package com.bindsol.mx_astrobuddy.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/**
 * VedicAstro Design System Palette (matches src/index.css & AGENTS.md)
 */
object AstroColors {
    val Parchment = Color(0xFFF6F0E4)
    val ParchmentSubtle = Color(0xFFEFE6D5)
    val Surface = Color(0xFFFFFDF8)
    val SurfaceAlt = Color(0xFFFAF4E8)
    val Border = Color(0xFFDFD1B8)
    val BorderStrong = Color(0xFFC8B28E)

    val Ink = Color(0xFF1E1B33)
    val InkMuted = Color(0xFF5D5669)
    val InkSoft = Color(0xFF7F778A)

    val Vermilion = Color(0xFF9A3412)
    val VermilionDark = Color(0xFF7C2D12)
    val VermilionSoft = Color(0xFFF5E4D7)

    val Gold = Color(0xFFA16207)
    val GoldSoft = Color(0xFFFBF0D3)

    val Green = Color(0xFF166534)
    val GreenSoft = Color(0xFFE2F5E9)

    val Red = Color(0xFF991B1B)
    val RedSoft = Color(0xFFFCE8E6)
}

private val AstroLightColorScheme = lightColorScheme(
    primary = AstroColors.Vermilion,
    onPrimary = Color.White,
    primaryContainer = AstroColors.VermilionSoft,
    onPrimaryContainer = AstroColors.VermilionDark,
    secondary = AstroColors.Gold,
    onSecondary = Color.White,
    secondaryContainer = AstroColors.GoldSoft,
    onSecondaryContainer = AstroColors.Gold,
    tertiary = AstroColors.Ink,
    onTertiary = Color.White,
    background = AstroColors.Parchment,
    onBackground = AstroColors.Ink,
    surface = AstroColors.Surface,
    onSurface = AstroColors.Ink,
    surfaceVariant = AstroColors.SurfaceAlt,
    onSurfaceVariant = AstroColors.InkMuted,
    outline = AstroColors.BorderStrong,
    outlineVariant = AstroColors.Border,
    error = AstroColors.Red,
    errorContainer = AstroColors.RedSoft,
    onErrorContainer = AstroColors.Red,
)

private val AstroTypography = Typography(
    headlineSmall = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 28.sp,
        color = AstroColors.Ink,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 26.sp,
        color = AstroColors.Ink,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.sp,
        lineHeight = 20.sp,
        color = AstroColors.Ink,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = AstroColors.Ink,
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        color = AstroColors.InkMuted,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 11.5.sp,
        lineHeight = 14.sp,
        letterSpacing = 0.2.sp,
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 10.5.sp,
        lineHeight = 12.sp,
        letterSpacing = 0.3.sp,
    ),
)

@Composable
fun AstroBuddyTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = AstroLightColorScheme,
        typography = AstroTypography,
        content = content,
    )
}
