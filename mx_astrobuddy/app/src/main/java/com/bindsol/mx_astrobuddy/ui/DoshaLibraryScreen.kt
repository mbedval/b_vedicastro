package com.bindsol.mx_astrobuddy.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bindsol.mx_astrobuddy.DoshaEntry
import com.bindsol.mx_astrobuddy.ui.theme.AstroColors
import kotlinx.coroutines.launch

/**
 * Swipeable Dosha Library:
 * - Swipe LEFT or RIGHT to move between individual dosha cards (like pages).
 * - Scroll UP or DOWN inside each card to read Details, Key Impacts,
 *   Cancellation Details (Bhanga), and Remedies.
 */
@Composable
fun DoshaLibraryScreen(
    doshas: List<DoshaEntry>,
) {
    if (doshas.isEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(AstroColors.Parchment)
                .padding(24.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = "Dosha knowledge dataset could not be loaded.",
                style = MaterialTheme.typography.bodyMedium,
                color = AstroColors.InkMuted,
            )
        }
        return
    }

    val pagerState = rememberPagerState(pageCount = { doshas.size })
    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AstroColors.Parchment),
    ) {
        // Subtle swipe hint strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = "Swipe left / right for next dosha",
                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                color = AstroColors.InkMuted,
            )
            Surface(
                shape = RoundedCornerShape(999.dp),
                color = AstroColors.Surface,
                border = BorderStroke(1.dp, AstroColors.BorderStrong),
            ) {
                Text(
                    text = "${pagerState.currentPage + 1} / ${doshas.size}",
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.5.sp,
                    color = AstroColors.VermilionDark,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
                )
            }
        }

        // Swipeable HorizontalPager: one full scrollable card per dosha
        HorizontalPager(
            state = pagerState,
            contentPadding = PaddingValues(horizontal = 14.dp),
            pageSpacing = 12.dp,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) { pageIndex ->
            DoshaDetailCard(dosha = doshas[pageIndex])
        }

        // Bottom Prev / Page Dots / Next controls
        Surface(
            color = AstroColors.Surface,
            shadowElevation = 6.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.navigationBarsPadding()) {
                HorizontalDivider(color = AstroColors.Border)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    PagerArrowButton(
                        label = "Prev",
                        isNext = false,
                        enabled = pagerState.currentPage > 0,
                        onClick = {
                            scope.launch {
                                pagerState.animateScrollToPage(pagerState.currentPage - 1)
                            }
                        },
                    )

                    // Compact page indicator dots
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val total = doshas.size
                        val current = pagerState.currentPage
                        val start = (current - 3).coerceAtLeast(0)
                        val end = (start + 7).coerceAtMost(total)
                        for (i in start until end) {
                            val active = i == current
                            Box(
                                modifier = Modifier
                                    .size(width = if (active) 18.dp else 6.dp, height = 6.dp)
                                    .clip(CircleShape)
                                    .background(
                                        if (active) AstroColors.Vermilion else AstroColors.BorderStrong,
                                    )
                                    .clickable {
                                        scope.launch { pagerState.animateScrollToPage(i) }
                                    },
                            )
                        }
                    }

                    PagerArrowButton(
                        label = "Next",
                        isNext = true,
                        enabled = pagerState.currentPage < doshas.lastIndex,
                        onClick = {
                            scope.launch {
                                pagerState.animateScrollToPage(pagerState.currentPage + 1)
                            }
                        },
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun DoshaDetailCard(dosha: DoshaEntry) {
    val (sevBg, sevFg) = severityColors(dosha.severityDefault)
    val scrollState = rememberScrollState()

    Surface(
        shape = RoundedCornerShape(18.dp),
        color = AstroColors.Surface,
        border = BorderStroke(1.dp, AstroColors.BorderStrong),
        shadowElevation = 3.dp,
        modifier = Modifier
            .fillMaxSize()
            .padding(bottom = 10.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // --- 1. Header Section ---
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    TagBadge(
                        text = dosha.category,
                        bg = AstroColors.SurfaceAlt,
                        fg = AstroColors.InkMuted,
                        border = AstroColors.Border,
                    )
                    TagBadge(
                        text = dosha.severityDefault.replaceFirstChar { it.uppercase() },
                        bg = sevBg,
                        fg = sevFg,
                        border = sevFg.copy(alpha = 0.25f),
                    )
                    dosha.primaryPlanets.forEach { planet ->
                        TagBadge(
                            text = planet,
                            bg = AstroColors.VermilionSoft,
                            fg = AstroColors.VermilionDark,
                            border = AstroColors.Vermilion.copy(alpha = 0.2f),
                        )
                    }
                }

                Text(
                    text = dosha.name,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Bold,
                    fontSize = 26.sp,
                    lineHeight = 30.sp,
                    color = AstroColors.Ink,
                )

                if (dosha.sanskritName.isNotBlank()) {
                    Text(
                        text = dosha.sanskritName,
                        style = MaterialTheme.typography.bodyMedium.copy(
                            fontWeight = FontWeight.Medium,
                        ),
                        color = AstroColors.Vermilion,
                    )
                }

                Text(
                    text = dosha.shortSummary,
                    style = MaterialTheme.typography.bodyMedium.copy(lineHeight = 21.sp),
                    color = AstroColors.Ink,
                )
            }

            HorizontalDivider(color = AstroColors.Border)

            // --- 2. Formation & Classical Detail ---
            SectionBlock(
                title = "Formation & Classical Detail",
                accent = AstroColors.Ink,
            ) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = AstroColors.SurfaceAlt,
                    border = BorderStroke(1.dp, AstroColors.Border),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = "HOW IT FORMS",
                            style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 0.8.sp),
                            color = AstroColors.InkSoft,
                        )
                        Text(
                            text = dosha.formationRule,
                            style = MaterialTheme.typography.bodyMedium.copy(lineHeight = 20.sp),
                            color = AstroColors.Ink,
                        )
                        if (dosha.classicalContext.isNotBlank()) {
                            HorizontalDivider(color = AstroColors.Border.copy(alpha = 0.7f))
                            Text(
                                text = dosha.classicalContext,
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontSize = 12.5.sp,
                                    lineHeight = 18.sp,
                                ),
                                color = AstroColors.InkMuted,
                            )
                        }
                        if (dosha.modernPerspective.isNotBlank()) {
                            Text(
                                text = dosha.modernPerspective,
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontSize = 12.5.sp,
                                    fontStyle = FontStyle.Italic,
                                    lineHeight = 18.sp,
                                ),
                                color = AstroColors.InkMuted,
                            )
                        }
                    }
                }

                if (dosha.lifeAreas.isNotEmpty()) {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        dosha.lifeAreas.forEach { area ->
                            TagBadge(
                                text = area,
                                bg = AstroColors.ParchmentSubtle,
                                fg = AstroColors.Ink,
                                border = AstroColors.Border,
                            )
                        }
                    }
                }
            }

            // --- 3. Key Impacts ---
            if (dosha.impacts.isNotEmpty()) {
                SectionBlock(
                    title = "Key Impacts",
                    accent = AstroColors.Red,
                ) {
                    dosha.impacts.forEach { impact ->
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = AstroColors.RedSoft.copy(alpha = 0.55f),
                            border = BorderStroke(1.dp, AstroColors.Red.copy(alpha = 0.16f)),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(3.dp),
                            ) {
                                Text(
                                    text = impact.domain,
                                    style = MaterialTheme.typography.titleMedium.copy(
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                    ),
                                    color = AstroColors.Red,
                                )
                                Text(
                                    text = impact.text,
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        fontSize = 13.sp,
                                        lineHeight = 18.5.sp,
                                    ),
                                    color = AstroColors.Ink,
                                )
                            }
                        }
                    }
                }
            }

            // --- 4. Cancellation Details (Bhanga) ---
            if (dosha.cancellations.isNotEmpty()) {
                SectionBlock(
                    title = "Cancellation Details (Bhanga)",
                    accent = AstroColors.Green,
                ) {
                    dosha.cancellations.forEach { cancel ->
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = AstroColors.GreenSoft.copy(alpha = 0.65f),
                            border = BorderStroke(1.dp, AstroColors.Green.copy(alpha = 0.2f)),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.Top,
                            ) {
                                Icon(
                                    imageVector = AstroIcons.Shield,
                                    contentDescription = null,
                                    tint = AstroColors.Green,
                                    modifier = Modifier.padding(top = 2.dp).size(16.dp),
                                )
                                Spacer(modifier = Modifier.width(9.dp))
                                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        text = cancel.ruleTitle,
                                        style = MaterialTheme.typography.titleMedium.copy(
                                            fontSize = 13.5.sp,
                                            fontWeight = FontWeight.Bold,
                                        ),
                                        color = AstroColors.Green,
                                    )
                                    Text(
                                        text = cancel.ruleDetail,
                                        style = MaterialTheme.typography.bodySmall.copy(
                                            fontSize = 12.8.sp,
                                            lineHeight = 18.sp,
                                        ),
                                        color = AstroColors.Ink,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // --- 5. Remedies ---
            if (dosha.remedies.isNotEmpty()) {
                SectionBlock(
                    title = "Remedies & Guidance",
                    accent = AstroColors.Gold,
                ) {
                    dosha.remedies.forEach { remedy ->
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = AstroColors.GoldSoft.copy(alpha = 0.45f),
                            border = BorderStroke(1.dp, AstroColors.Gold.copy(alpha = 0.22f)),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(5.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    TagBadge(
                                        text = formatRemedyType(remedy.type),
                                        bg = AstroColors.Surface,
                                        fg = AstroColors.Gold,
                                        border = AstroColors.Gold.copy(alpha = 0.35f),
                                    )
                                    remedy.timing?.let { timing ->
                                        Text(
                                            text = timing,
                                            style = MaterialTheme.typography.bodySmall.copy(
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Medium,
                                            ),
                                            color = AstroColors.InkMuted,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                }

                                Text(
                                    text = remedy.title,
                                    style = MaterialTheme.typography.titleMedium.copy(
                                        fontSize = 14.5.sp,
                                        fontWeight = FontWeight.Bold,
                                    ),
                                    color = AstroColors.Ink,
                                )

                                Text(
                                    text = remedy.description,
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        fontSize = 13.sp,
                                        lineHeight = 18.5.sp,
                                    ),
                                    color = AstroColors.Ink,
                                )

                                remedy.mantraText?.let { mantra ->
                                    Surface(
                                        shape = RoundedCornerShape(8.dp),
                                        color = AstroColors.Surface,
                                        border = BorderStroke(1.dp, AstroColors.BorderStrong),
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Text(
                                            text = "\"$mantra\"",
                                            fontFamily = FontFamily.Serif,
                                            fontStyle = FontStyle.Italic,
                                            fontWeight = FontWeight.SemiBold,
                                            fontSize = 14.sp,
                                            color = AstroColors.VermilionDark,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                                        )
                                    }
                                }

                                remedy.cautionNote?.let { caution ->
                                    Text(
                                        text = "Note: $caution",
                                        style = MaterialTheme.typography.bodySmall.copy(
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Medium,
                                        ),
                                        color = AstroColors.Red,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
        }
    }
}

@Composable
private fun SectionBlock(
    title: String,
    accent: Color,
    content: @Composable () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .width(4.dp)
                    .height(18.dp)
                    .clip(RoundedCornerShape(99.dp))
                    .background(accent),
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = title,
                fontFamily = FontFamily.Serif,
                fontWeight = FontWeight.Bold,
                fontSize = 19.sp,
                color = AstroColors.Ink,
            )
        }
        content()
    }
}

@Composable
private fun TagBadge(
    text: String,
    bg: Color,
    fg: Color,
    border: Color,
) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = bg,
        border = BorderStroke(1.dp, border),
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.5.sp),
            color = fg,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
        )
    }
}

@Composable
private fun PagerArrowButton(
    label: String,
    isNext: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(999.dp),
        color = if (enabled) AstroColors.SurfaceAlt else AstroColors.ParchmentSubtle.copy(alpha = 0.5f),
        border = BorderStroke(
            1.dp,
            if (enabled) AstroColors.BorderStrong else AstroColors.Border,
        ),
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .clickable(enabled = enabled, onClick = onClick),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 13.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (!isNext) {
                Icon(
                    imageVector = AstroIcons.ChevronLeft,
                    contentDescription = "Previous dosha",
                    tint = if (enabled) AstroColors.Ink else AstroColors.InkSoft.copy(alpha = 0.5f),
                    modifier = Modifier.size(16.dp),
                )
                Spacer(modifier = Modifier.width(3.dp))
            }
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                color = if (enabled) AstroColors.Ink else AstroColors.InkSoft.copy(alpha = 0.5f),
            )
            if (isNext) {
                Spacer(modifier = Modifier.width(3.dp))
                Icon(
                    imageVector = AstroIcons.ChevronRight,
                    contentDescription = "Next dosha",
                    tint = if (enabled) AstroColors.Ink else AstroColors.InkSoft.copy(alpha = 0.5f),
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

private fun severityColors(severity: String): Pair<Color, Color> =
    when (severity.lowercase()) {
        "high", "severe", "major" -> AstroColors.RedSoft to AstroColors.Red
        "low", "mild", "minor" -> AstroColors.GreenSoft to AstroColors.Green
        else -> AstroColors.GoldSoft to AstroColors.Gold
    }

private fun formatRemedyType(raw: String): String =
    when (raw.lowercase()) {
        "mantra" -> "Mantra"
        "charity" -> "Charity / Daan"
        "puja" -> "Puja / Ritual"
        "lifestyle" -> "Lifestyle"
        "gemstone_note" -> "Gemstone Note"
        else -> raw.replace('_', ' ').replaceFirstChar { it.uppercase() }
    }
