package com.bindsol.mx_astrobuddy.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bindsol.mx_astrobuddy.R
import com.bindsol.mx_astrobuddy.UserProfile
import com.bindsol.mx_astrobuddy.ui.theme.AstroColors

/**
 * Single-user home dashboard presenting the user's saved profile and
 * primary navigation cards: Kundali, Time Analysis (Vedic Guru), and Dosha (Dosha Library),
 * plus secondary modules (Match Making & Backtest Lab).
 */
@Composable
fun DashboardScreen(
    profile: UserProfile,
    doshaCount: Int,
    onEditProfile: () -> Unit,
    onOpenKundali: () -> Unit,
    onOpenTimeAnalysis: () -> Unit,
    onOpenDosha: () -> Unit,
    onOpenMatchMaking: () -> Unit,
    onOpenBacktest: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(AstroColors.Parchment)
            .verticalScroll(rememberScrollState())
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Profile Hero Card
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = AstroColors.Surface,
            border = BorderStroke(1.dp, AstroColors.BorderStrong),
            shadowElevation = 3.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(AstroColors.Surface, AstroColors.SurfaceAlt),
                        ),
                    )
                    .padding(16.dp),
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = AstroColors.Surface,
                            border = BorderStroke(1.dp, AstroColors.BorderStrong),
                            modifier = Modifier.size(50.dp),
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Image(
                                    painter = painterResource(id = R.drawable.bindsol_logo),
                                    contentDescription = "mx_astrobuddy",
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier.size(44.dp),
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Namaste, ${profile.name}",
                                fontFamily = FontFamily.Serif,
                                fontWeight = FontWeight.Bold,
                                fontSize = 22.sp,
                                color = AstroColors.Ink,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = profile.shortPlace,
                                style = MaterialTheme.typography.bodySmall,
                                color = AstroColors.InkMuted,
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = AstroColors.VermilionSoft,
                            border = BorderStroke(1.dp, AstroColors.Vermilion.copy(alpha = 0.35f)),
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .clickable(onClick = onEditProfile),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = AstroIcons.Edit,
                                    contentDescription = "Edit details",
                                    tint = AstroColors.VermilionDark,
                                    modifier = Modifier.size(13.dp),
                                )
                                Spacer(modifier = Modifier.width(5.dp))
                                Text(
                                    text = "Edit",
                                    style = MaterialTheme.typography.labelMedium.copy(
                                        fontWeight = FontWeight.Bold,
                                    ),
                                    color = AstroColors.VermilionDark,
                                )
                            }
                        }
                    }

                    // Compact birth details summary badges
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        ProfileMetaChip(
                            label = profile.date,
                            modifier = Modifier.weight(1f),
                        )
                        ProfileMetaChip(
                            label = profile.displayTime,
                            modifier = Modifier.weight(0.7f),
                        )
                        ProfileMetaChip(
                            label = profile.ayanamsha.uppercase(),
                            tint = AstroColors.GoldSoft,
                            textColor = AstroColors.Gold,
                            modifier = Modifier.weight(0.8f),
                        )
                    }
                }
            }
        }

        // Primary Features Header
        Text(
            text = "YOUR VEDIC MODULES",
            style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.2.sp),
            color = AstroColors.InkSoft,
            modifier = Modifier.padding(start = 4.dp, top = 2.dp),
        )

        // 1. Kundali
        DashboardFeatureCard(
            icon = AstroIcons.Kundali,
            badgeText = "D1 & D9 CHART",
            badgeBg = AstroColors.VermilionSoft,
            badgeFg = AstroColors.VermilionDark,
            title = "Kundali",
            description = "View your Lagna (D1) and Navamsa (D9) charts, planet table, Vimshottari Dasha & active dosha analysis.",
            onClick = onOpenKundali,
        )

        // 2. Time Analysis -> Vedic Guru
        DashboardFeatureCard(
            icon = AstroIcons.Guru,
            badgeText = "VEDIC GURU",
            badgeBg = AstroColors.GoldSoft,
            badgeFg = AstroColors.Gold,
            title = "Time Analysis",
            description = "Explore daily Panchang, auspicious Muhurat windows, Navatara harmony & personalized remedy schedule.",
            onClick = onOpenTimeAnalysis,
        )

        // 3. Dosha -> Dosha Library (swipe left/right cards)
        DashboardFeatureCard(
            icon = AstroIcons.Library,
            badgeText = if (doshaCount > 0) "$doshaCount DOSHAS · SWIPE" else "DOSHA LIBRARY",
            badgeBg = AstroColors.GreenSoft,
            badgeFg = AstroColors.Green,
            title = "Dosha",
            description = "Swipe left or right across individual dosha cards with key impacts, cancellations & remedies.",
            onClick = onOpenDosha,
        )

        // More Modules
        Text(
            text = "MORE TOOLS",
            style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.2.sp),
            color = AstroColors.InkSoft,
            modifier = Modifier.padding(start = 4.dp, top = 4.dp),
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            CompactToolCard(
                icon = AstroIcons.Match,
                title = "Match Making",
                subtitle = "Purush & Prakriti",
                onClick = onOpenMatchMaking,
                modifier = Modifier.weight(1f),
            )
            CompactToolCard(
                icon = AstroIcons.Backtest,
                title = "Backtest Lab",
                subtitle = "Event timing",
                onClick = onOpenBacktest,
                modifier = Modifier.weight(1f),
            )
        }

        Spacer(modifier = Modifier.height(6.dp))
    }
}

@Composable
private fun ProfileMetaChip(
    label: String,
    tint: Color = AstroColors.SurfaceAlt,
    textColor: Color = AstroColors.Ink,
    modifier: Modifier = Modifier,
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = tint,
        border = BorderStroke(1.dp, AstroColors.Border),
        modifier = modifier,
    ) {
        Box(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = label,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Medium,
                fontSize = 11.5.sp,
                color = textColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun DashboardFeatureCard(
    icon: ImageVector,
    badgeText: String,
    badgeBg: Color,
    badgeFg: Color,
    title: String,
    description: String,
    onClick: () -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(16.dp),
        color = AstroColors.Surface,
        border = BorderStroke(1.dp, AstroColors.Border),
        shadowElevation = 2.dp,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .clickable(onClick = onClick),
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .size(52.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(badgeBg),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = badgeFg,
                    modifier = Modifier.size(26.dp),
                )
            }
            Spacer(modifier = Modifier.width(14.dp))
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = badgeBg,
                ) {
                    Text(
                        text = badgeText,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 9.5.sp,
                            letterSpacing = 0.7.sp,
                        ),
                        color = badgeFg,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                    )
                }
                Text(
                    text = title,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Bold,
                    fontSize = 22.sp,
                    color = AstroColors.Ink,
                )
                Text(
                    text = description,
                    style = MaterialTheme.typography.bodySmall.copy(
                        fontSize = 12.5.sp,
                        lineHeight = 17.sp,
                    ),
                    color = AstroColors.InkMuted,
                )
            }
            Spacer(modifier = Modifier.width(6.dp))
            Icon(
                imageVector = AstroIcons.ChevronRight,
                contentDescription = "Open $title",
                tint = AstroColors.BorderStrong,
                modifier = Modifier.size(22.dp),
            )
        }
    }
}

@Composable
private fun CompactToolCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = AstroColors.Surface,
        border = BorderStroke(1.dp, AstroColors.Border),
        shadowElevation = 1.dp,
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick),
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(AstroColors.SurfaceAlt),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = AstroColors.Ink,
                    modifier = Modifier.size(19.dp),
                )
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = AstroColors.Ink,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = AstroColors.InkMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
