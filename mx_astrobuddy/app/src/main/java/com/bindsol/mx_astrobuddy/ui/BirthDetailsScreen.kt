package com.bindsol.mx_astrobuddy.ui

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.bindsol.mx_astrobuddy.AyanamshaOption
import com.bindsol.mx_astrobuddy.CityOption
import com.bindsol.mx_astrobuddy.CityRepository
import com.bindsol.mx_astrobuddy.R
import com.bindsol.mx_astrobuddy.UserProfile
import com.bindsol.mx_astrobuddy.ui.theme.AstroColors
import kotlinx.coroutines.delay
import java.util.Locale

/**
 * Single-user onboarding / login-style birth details screen.
 * Uses a sticky bottom "Next" bar + full verticalScroll + imePadding so the button
 * is ALWAYS visible and reachable after choosing any option (including Ayanamsha).
 */
@Composable
fun BirthDetailsScreen(
    initialProfile: UserProfile?,
    isEditing: Boolean,
    onContinue: (UserProfile) -> Unit,
    onCancel: (() -> Unit)? = null,
) {
    val context = LocalContext.current

    var name by remember { mutableStateOf(initialProfile?.name.orEmpty()) }
    var date by remember { mutableStateOf(initialProfile?.date ?: "1995-05-15") }
    var time by remember { mutableStateOf(initialProfile?.displayTime ?: "08:30") }
    var placeLabel by remember { mutableStateOf(initialProfile?.placeLabel ?: "New Delhi, Delhi, India") }
    var latitude by remember { mutableDoubleStateOf(initialProfile?.latitude ?: 28.6139) }
    var longitude by remember { mutableDoubleStateOf(initialProfile?.longitude ?: 77.209) }
    var timezone by remember { mutableStateOf(initialProfile?.timezone ?: "Asia/Kolkata") }
    var ayanamsha by remember { mutableStateOf(initialProfile?.ayanamsha ?: "lahiri") }
    var showCityPicker by remember { mutableStateOf(false) }

    fun openDatePicker() {
        val parts = date.split("-").mapNotNull { it.toIntOrNull() }
        val initY = parts.getOrNull(0) ?: 1995
        val initM = ((parts.getOrNull(1) ?: 5) - 1).coerceIn(0, 11)
        val initD = (parts.getOrNull(2) ?: 15).coerceIn(1, 31)
        DatePickerDialog(
            context,
            { _, y, m, d ->
                date = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, d)
            },
            initY,
            initM,
            initD,
        ).show()
    }

    fun openTimePicker() {
        val parts = time.split(":").mapNotNull { it.toIntOrNull() }
        val initH = (parts.getOrNull(0) ?: 8).coerceIn(0, 23)
        val initMin = (parts.getOrNull(1) ?: 30).coerceIn(0, 59)
        TimePickerDialog(
            context,
            { _, h, min ->
                time = String.format(Locale.US, "%02d:%02d", h, min)
            },
            initH,
            initMin,
            true,
        ).show()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(AstroColors.SurfaceAlt, AstroColors.Parchment),
                ),
            )
            .statusBarsPadding()
            .imePadding(),
    ) {
        // Optional edit-mode top bar to return straight to Dashboard
        if (isEditing && onCancel != null) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                TextButton(onClick = onCancel) {
                    Icon(
                        imageVector = AstroIcons.ArrowBack,
                        contentDescription = null,
                        tint = AstroColors.Vermilion,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Dashboard",
                        fontWeight = FontWeight.SemiBold,
                        color = AstroColors.Vermilion,
                    )
                }
            }
        }

        // Scrollable form body
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Branded Header
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Surface(
                    shape = CircleShape,
                    color = AstroColors.Surface,
                    border = BorderStroke(1.5.dp, AstroColors.BorderStrong),
                    shadowElevation = 4.dp,
                    modifier = Modifier.size(if (isEditing) 66.dp else 86.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Image(
                            painter = painterResource(id = R.drawable.bindsol_logo),
                            contentDescription = "mx_astrobuddy logo",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.size(if (isEditing) 56.dp else 74.dp),
                        )
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = if (isEditing) "Edit Birth Details" else "Welcome to mx_astrobuddy",
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Bold,
                    fontSize = 26.sp,
                    color = AstroColors.Ink,
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (isEditing) {
                        "Update your saved single-user birth profile"
                    } else {
                        "Enter your birth details once to unlock your personal Vedic dashboard"
                    },
                    style = MaterialTheme.typography.bodySmall.copy(fontSize = 13.sp),
                    color = AstroColors.InkMuted,
                )
            }

            // Form Card
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = AstroColors.Surface,
                border = BorderStroke(1.dp, AstroColors.Border),
                shadowElevation = 3.dp,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    // Name
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        FieldLabel(icon = AstroIcons.User, text = "Your Name")
                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            placeholder = { Text("e.g. Aarav Sharma", color = AstroColors.InkSoft) },
                            singleLine = true,
                            shape = RoundedCornerShape(10.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedBorderColor = AstroColors.Vermilion,
                                unfocusedBorderColor = AstroColors.BorderStrong,
                                focusedContainerColor = AstroColors.Surface,
                                unfocusedContainerColor = AstroColors.SurfaceAlt,
                                focusedTextColor = AstroColors.Ink,
                                unfocusedTextColor = AstroColors.Ink,
                                cursorColor = AstroColors.Vermilion,
                            ),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }

                    // Date & Time Row (native Android dialogs — super smooth & zero scroll bugs!)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        PickerFieldCard(
                            icon = AstroIcons.Calendar,
                            label = "Birth Date",
                            value = date,
                            onClick = ::openDatePicker,
                            modifier = Modifier.weight(1.15f),
                        )
                        PickerFieldCard(
                            icon = AstroIcons.Clock,
                            label = "Time (24h)",
                            value = time,
                            onClick = ::openTimePicker,
                            modifier = Modifier.weight(0.85f),
                        )
                    }

                    // Place of Birth (searchable dialog with offline + online Open-Meteo geocoding)
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        FieldLabel(icon = AstroIcons.Location, text = "Place of Birth")
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = AstroColors.SurfaceAlt,
                            border = BorderStroke(1.dp, AstroColors.BorderStrong),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { showCityPicker = true },
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 13.dp, vertical = 13.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = placeLabel,
                                        style = MaterialTheme.typography.bodyMedium.copy(
                                            fontWeight = FontWeight.Medium,
                                        ),
                                        color = AstroColors.Ink,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = String.format(
                                            Locale.US,
                                            "%.2f°, %.2f° · %s",
                                            latitude,
                                            longitude,
                                            timezone,
                                        ),
                                        fontFamily = FontFamily.Monospace,
                                        fontSize = 11.sp,
                                        color = AstroColors.InkMuted,
                                    )
                                }
                                Text(
                                    text = "Change",
                                    style = MaterialTheme.typography.labelMedium.copy(
                                        fontWeight = FontWeight.Bold,
                                    ),
                                    color = AstroColors.Vermilion,
                                )
                            }
                        }
                    }

                    HorizontalDivider(color = AstroColors.Border)

                    // Ayanamsha selector (clean radio cards — never traps focus or blocks scrolling!)
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        FieldLabel(icon = AstroIcons.Spark, text = "Ayanamsha")
                        AyanamshaOption.entries.forEach { option ->
                            val selected = ayanamsha == option.id
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = if (selected) AstroColors.VermilionSoft else AstroColors.SurfaceAlt,
                                border = BorderStroke(
                                    width = if (selected) 1.5.dp else 1.dp,
                                    color = if (selected) AstroColors.Vermilion else AstroColors.Border,
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .clickable(role = Role.RadioButton) {
                                        ayanamsha = option.id
                                    },
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    RadioButton(
                                        selected = selected,
                                        onClick = { ayanamsha = option.id },
                                        colors = RadioButtonDefaults.colors(
                                            selectedColor = AstroColors.Vermilion,
                                            unselectedColor = AstroColors.InkSoft,
                                        ),
                                    )
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = option.label,
                                            style = MaterialTheme.typography.bodyMedium.copy(
                                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                            ),
                                            color = if (selected) AstroColors.VermilionDark else AstroColors.Ink,
                                        )
                                        Text(
                                            text = option.shortNote,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = AstroColors.InkMuted,
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
        }

        // Sticky Bottom "Next →" Action Bar — ALWAYS visible & clickable!
        Surface(
            color = AstroColors.Surface,
            shadowElevation = 8.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(modifier = Modifier.navigationBarsPadding()) {
                HorizontalDivider(color = AstroColors.Border)
                Box(modifier = Modifier.padding(horizontal = 18.dp, vertical = 12.dp)) {
                    Button(
                        onClick = {
                            onContinue(
                                UserProfile(
                                    name = name.trim().ifEmpty { "My Chart" },
                                    date = date,
                                    time = if (time.length == 5) "$time:00" else time,
                                    placeLabel = placeLabel,
                                    latitude = latitude,
                                    longitude = longitude,
                                    timezone = timezone,
                                    ayanamsha = ayanamsha,
                                    nodeType = initialProfile?.nodeType ?: "mean",
                                ),
                            )
                        },
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = AstroColors.Vermilion,
                            contentColor = Color.White,
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp),
                    ) {
                        Text(
                            text = if (isEditing) "Save & Open Dashboard" else "Next · Open Dashboard",
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontWeight = FontWeight.Bold,
                                fontSize = 16.sp,
                            ),
                            color = Color.White,
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Icon(
                            imageVector = AstroIcons.ArrowForward,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(19.dp),
                        )
                    }
                }
            }
        }
    }

    if (showCityPicker) {
        CityPickerDialog(
            initialQuery = placeLabel.substringBefore(','),
            onDismiss = { showCityPicker = false },
            onSelect = { city ->
                placeLabel = city.label
                latitude = city.latitude
                longitude = city.longitude
                timezone = city.timezone
                showCityPicker = false
            },
        )
    }
}

@Composable
private fun FieldLabel(icon: androidx.compose.ui.graphics.vector.ImageVector, text: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = AstroColors.Vermilion,
            modifier = Modifier.size(15.dp),
        )
        Spacer(modifier = Modifier.width(6.dp))
        Text(
            text = text,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.5.sp,
            ),
            color = AstroColors.Ink,
        )
    }
}

@Composable
private fun PickerFieldCard(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    value: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(5.dp)) {
        FieldLabel(icon = icon, text = label)
        Surface(
            shape = RoundedCornerShape(10.dp),
            color = AstroColors.SurfaceAlt,
            border = BorderStroke(1.dp, AstroColors.BorderStrong),
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .clickable(onClick = onClick),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = value,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 14.5.sp,
                    color = AstroColors.Ink,
                )
            }
        }
    }
}

@Composable
private fun CityPickerDialog(
    initialQuery: String,
    onDismiss: () -> Unit,
    onSelect: (CityOption) -> Unit,
) {
    val context = LocalContext.current
    var query by remember { mutableStateOf("") }
    var results by remember { mutableStateOf(CityRepository.filterOffline(context, "", 20)) }
    var isSearching by remember { mutableStateOf(false) }
    var isOnlineResult by remember { mutableStateOf(false) }

    LaunchedEffect(query) {
        val trimmed = query.trim()
        if (trimmed.length < 2) {
            results = CityRepository.filterOffline(context, trimmed, 28)
            isOnlineResult = false
            isSearching = false
            return@LaunchedEffect
        }
        isSearching = true
        delay(260)
        val res = CityRepository.search(context, trimmed)
        results = res.cities
        isOnlineResult = res.isOnline
        isSearching = false
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = AstroColors.Surface,
            border = BorderStroke(1.dp, AstroColors.Border),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 24.dp)
                .heightIn(min = 320.dp, max = 560.dp),
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "Select Birth Place",
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                        color = AstroColors.Ink,
                    )
                    TextButton(onClick = onDismiss) {
                        Text("Close", color = AstroColors.Vermilion, fontWeight = FontWeight.SemiBold)
                    }
                }

                Spacer(modifier = Modifier.height(8.dp))

                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = {
                        Text(
                            "Search city (e.g. $initialQuery, Pune, London)",
                            color = AstroColors.InkSoft,
                        )
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    trailingIcon = {
                        if (isSearching) {
                            CircularProgressIndicator(
                                strokeWidth = 2.dp,
                                color = AstroColors.Vermilion,
                                modifier = Modifier.size(18.dp),
                            )
                        }
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = AstroColors.Vermilion,
                        unfocusedBorderColor = AstroColors.BorderStrong,
                        focusedTextColor = AstroColors.Ink,
                        unfocusedTextColor = AstroColors.Ink,
                    ),
                    modifier = Modifier.fillMaxWidth(),
                )

                Spacer(modifier = Modifier.height(6.dp))

                Text(
                    text = if (isOnlineResult) {
                        "Live worldwide results (Open-Meteo)"
                    } else {
                        "Offline city list · type 2+ letters to search worldwide"
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = AstroColors.InkSoft,
                )

                Spacer(modifier = Modifier.height(8.dp))
                HorizontalDivider(color = AstroColors.Border)

                LazyColumn(modifier = Modifier.weight(1f, fill = false)) {
                    items(results) { city ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onSelect(city) }
                                .padding(vertical = 11.dp, horizontal = 4.dp),
                        ) {
                            Text(
                                text = city.label,
                                style = MaterialTheme.typography.bodyMedium.copy(
                                    fontWeight = FontWeight.Medium,
                                ),
                                color = AstroColors.Ink,
                            )
                            Text(
                                text = String.format(
                                    Locale.US,
                                    "%.2f°, %.2f° · %s",
                                    city.latitude,
                                    city.longitude,
                                    city.timezone,
                                ),
                                fontFamily = FontFamily.Monospace,
                                fontSize = 11.sp,
                                color = AstroColors.InkMuted,
                            )
                        }
                        HorizontalDivider(color = AstroColors.Border.copy(alpha = 0.6f))
                    }
                }
            }
        }
    }
}
