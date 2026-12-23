package com.bindsol.mx_astrobuddy.ui

import android.os.Build
import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.bindsol.mx_astrobuddy.AstroModule
import com.bindsol.mx_astrobuddy.BuildConfig
import com.bindsol.mx_astrobuddy.DoshaRepository
import com.bindsol.mx_astrobuddy.LocalAssetHandler
import com.bindsol.mx_astrobuddy.R
import com.bindsol.mx_astrobuddy.UserProfile
import com.bindsol.mx_astrobuddy.UserProfileStore
import com.bindsol.mx_astrobuddy.applyUserProfileAndOpen
import com.bindsol.mx_astrobuddy.createAstroWebView
import com.bindsol.mx_astrobuddy.selectAstroModule
import com.bindsol.mx_astrobuddy.selectDisplayLang
import com.bindsol.mx_astrobuddy.ui.theme.AstroColors
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private enum class AppScreen {
    ONBOARDING,
    EDIT_PROFILE,
    DASHBOARD,
    KUNDALI,
    TIME_ANALYSIS,
    DOSHA_LIBRARY,
    MATCH_MAKING,
    BACKTEST,
}

@Composable
fun AstroBuddyApp(
    onPrintWebView: (WebView, String) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)

    val doshas = remember { DoshaRepository.loadAll(context) }

    var savedProfile by remember { mutableStateOf(UserProfileStore.load(context)) }
    var displayLang by remember { mutableStateOf(UserProfileStore.loadLang(context)) }
    var currentScreen by remember {
        mutableStateOf(if (savedProfile == null) AppScreen.ONBOARDING else AppScreen.DASHBOARD)
    }

    var loadProgress by remember { mutableIntStateOf(0) }
    var isEngineReady by remember { mutableStateOf(false) }
    var showSplash by remember { mutableStateOf(true) }
    var showAboutDialog by remember { mutableStateOf(false) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var pendingProfileSync by remember { mutableStateOf(false) }
    var pendingModule by remember { mutableStateOf<AstroModule?>(null) }

    // Brief branded splash screen on cold launch
    LaunchedEffect(Unit) {
        delay(850)
        showSplash = false
    }

    fun isWebScreen(screen: AppScreen): Boolean = when (screen) {
        AppScreen.KUNDALI,
        AppScreen.TIME_ANALYSIS,
        AppScreen.MATCH_MAKING,
        AppScreen.BACKTEST -> true
        else -> false
    }

    fun moduleForScreen(screen: AppScreen): AstroModule? = when (screen) {
        AppScreen.KUNDALI -> AstroModule.KUNDALI
        AppScreen.TIME_ANALYSIS -> AstroModule.GURU
        AppScreen.MATCH_MAKING -> AstroModule.MATCH
        AppScreen.BACKTEST -> AstroModule.BACKTEST
        AppScreen.DOSHA_LIBRARY -> AstroModule.LIBRARY
        else -> null
    }

    fun openScreen(target: AppScreen) {
        currentScreen = target
        scope.launch { drawerState.close() }
        val mod = moduleForScreen(target)
        if (mod != null && isWebScreen(target)) {
            val wv = webViewRef
            val profile = savedProfile
            if (wv != null && isEngineReady) {
                if (pendingProfileSync && profile != null) {
                    wv.applyUserProfileAndOpen(profile, mod)
                    pendingProfileSync = false
                } else {
                    wv.selectAstroModule(mod)
                }
                wv.selectDisplayLang(displayLang)
                pendingModule = null
            } else {
                pendingModule = mod
            }
        }
    }

    fun handleSaveProfile(profile: UserProfile) {
        UserProfileStore.save(context, profile)
        savedProfile = profile
        pendingProfileSync = true
        val wv = webViewRef
        if (wv != null && isEngineReady) {
            wv.applyUserProfileAndOpen(profile, AstroModule.KUNDALI)
            pendingProfileSync = false
        }
        currentScreen = AppScreen.DASHBOARD
    }

    fun toggleLang(target: String) {
        val safe = if (target == "hi") "hi" else "en"
        displayLang = safe
        UserProfileStore.saveLang(context, safe)
        webViewRef?.selectDisplayLang(safe)
    }

    fun triggerPrint() {
        val wv = webViewRef
        if (wv != null && isWebScreen(currentScreen)) {
            scope.launch { drawerState.close() }
            val modKey = moduleForScreen(currentScreen)?.key ?: "kundali"
            onPrintWebView(wv, "mx_astrobuddy_$modKey")
        }
    }

    // Back button hierarchy: Drawer -> About -> Edit/Feature screens -> Dashboard -> Exit
    BackHandler(
        enabled = drawerState.isOpen ||
            showAboutDialog ||
            (currentScreen != AppScreen.DASHBOARD && currentScreen != AppScreen.ONBOARDING),
    ) {
        when {
            drawerState.isOpen -> scope.launch { drawerState.close() }
            showAboutDialog -> showAboutDialog = false
            currentScreen != AppScreen.DASHBOARD && currentScreen != AppScreen.ONBOARDING -> {
                currentScreen = AppScreen.DASHBOARD
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize().background(AstroColors.Parchment)) {
        if (currentScreen == AppScreen.ONBOARDING || currentScreen == AppScreen.EDIT_PROFILE) {
            BirthDetailsScreen(
                initialProfile = savedProfile,
                isEditing = currentScreen == AppScreen.EDIT_PROFILE,
                onContinue = ::handleSaveProfile,
                onCancel = if (currentScreen == AppScreen.EDIT_PROFILE) {
                    { currentScreen = AppScreen.DASHBOARD }
                } else {
                    null
                },
            )
        } else {
            val activeWebScreen = isWebScreen(currentScreen)
            ModalNavigationDrawer(
                drawerState = drawerState,
                gesturesEnabled = drawerState.isOpen,
                drawerContent = {
                    ProjectMenuDrawer(
                        profile = savedProfile,
                        currentScreen = currentScreen,
                        displayLang = displayLang,
                        canPrint = activeWebScreen,
                        onNavigate = ::openScreen,
                        onEditProfile = {
                            scope.launch { drawerState.close() }
                            currentScreen = AppScreen.EDIT_PROFILE
                        },
                        onSelectLang = ::toggleLang,
                        onPrint = ::triggerPrint,
                        onReload = {
                            scope.launch { drawerState.close() }
                            isEngineReady = false
                            pendingProfileSync = true
                            pendingModule = moduleForScreen(currentScreen)
                            webViewRef?.loadUrl(LocalAssetHandler.START_URL)
                        },
                        onShowAbout = {
                            scope.launch { drawerState.close() }
                            showAboutDialog = true
                        },
                    )
                },
            ) {
                Column(modifier = Modifier.fillMaxSize().background(AstroColors.Parchment)) {
                    // Unified Top App Bar with Dashboard back navigation on every inner page
                    AstroTopBar(
                        currentScreen = currentScreen,
                        displayLang = displayLang,
                        showPrint = activeWebScreen,
                        onMenuOrBack = {
                            if (currentScreen == AppScreen.DASHBOARD) {
                                scope.launch { drawerState.open() }
                            } else {
                                currentScreen = AppScreen.DASHBOARD
                            }
                        },
                        onOpenMenu = { scope.launch { drawerState.open() } },
                        onToggleLang = { toggleLang(if (displayLang == "en") "hi" else "en") },
                        onPrint = ::triggerPrint,
                    )

                    if (activeWebScreen && loadProgress in 1..99) {
                        LinearProgressIndicator(
                            progress = { loadProgress / 100f },
                            modifier = Modifier.fillMaxWidth().height(2.5.dp),
                            color = AstroColors.Vermilion,
                            trackColor = AstroColors.VermilionSoft,
                        )
                    }

                    // Screen Content Area: keeps WebView warm once profile exists so switching
                    // between Dashboard, Kundali & Time Analysis is instantaneous & scroll-safe!
                    Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                        // Warm persistent WebView layer (mounted once profile is saved;
                        // set to View.GONE when native Dashboard/Dosha Library is visible
                        // so zero touch interception or swipe interference can occur!)
                        if (savedProfile != null) {
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .imePadding()
                                    .navigationBarsPadding(),
                            ) {
                                AndroidView(
                                    modifier = Modifier.fillMaxSize(),
                                    factory = { ctx ->
                                        createAstroWebView(
                                            context = ctx,
                                            onProgressChanged = { loadProgress = it },
                                            onPageReady = {
                                                isEngineReady = true
                                                val wv = webViewRef ?: return@createAstroWebView
                                                val target = pendingModule ?: moduleForScreen(currentScreen) ?: AstroModule.KUNDALI
                                                val profile = savedProfile
                                                if (profile != null) {
                                                    wv.applyUserProfileAndOpen(profile, target)
                                                    pendingProfileSync = false
                                                } else {
                                                    wv.selectAstroModule(target)
                                                }
                                                wv.selectDisplayLang(displayLang)
                                                pendingModule = null
                                            },
                                            onStateChanged = { _, lang ->
                                                displayLang = lang
                                                UserProfileStore.saveLang(context, lang)
                                            },
                                            onPrintRequested = { mod ->
                                                webViewRef?.let { wv ->
                                                    onPrintWebView(wv, "mx_astrobuddy_${mod.key}")
                                                }
                                            },
                                        ).also {
                                            it.visibility = if (activeWebScreen) android.view.View.VISIBLE else android.view.View.GONE
                                            webViewRef = it
                                        }
                                    },
                                    update = { view ->
                                        webViewRef = view
                                        view.visibility = if (activeWebScreen) android.view.View.VISIBLE else android.view.View.GONE
                                    },
                                )
                            }
                        }

                        // Native Compose overlays for Dashboard & Swipeable Dosha Library
                        when (currentScreen) {
                            AppScreen.DASHBOARD -> {
                                savedProfile?.let { profile ->
                                    DashboardScreen(
                                        profile = profile,
                                        doshaCount = doshas.size,
                                        onEditProfile = { currentScreen = AppScreen.EDIT_PROFILE },
                                        onOpenKundali = { openScreen(AppScreen.KUNDALI) },
                                        onOpenTimeAnalysis = { openScreen(AppScreen.TIME_ANALYSIS) },
                                        onOpenDosha = { openScreen(AppScreen.DOSHA_LIBRARY) },
                                        onOpenMatchMaking = { openScreen(AppScreen.MATCH_MAKING) },
                                        onOpenBacktest = { openScreen(AppScreen.BACKTEST) },
                                    )
                                }
                            }
                            AppScreen.DOSHA_LIBRARY -> {
                                DoshaLibraryScreen(doshas = doshas)
                            }
                            else -> Unit
                        }
                    }
                }
            }
        }

        // Branded Splash Overlay with bindsol.png
        AnimatedVisibility(
            visible = showSplash,
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            BrandedSplashOverlay()
        }

        if (showAboutDialog) {
            AboutAppDialog(onDismiss = { showAboutDialog = false })
        }
    }
}

@Composable
private fun AstroTopBar(
    currentScreen: AppScreen,
    displayLang: String,
    showPrint: Boolean,
    onMenuOrBack: () -> Unit,
    onOpenMenu: () -> Unit,
    onToggleLang: () -> Unit,
    onPrint: () -> Unit,
) {
    val isDashboard = currentScreen == AppScreen.DASHBOARD
    val (title, subtitle) = when (currentScreen) {
        AppScreen.DASHBOARD -> "mx_astrobuddy" to "Personal Vedic Dashboard"
        AppScreen.KUNDALI -> "Kundali" to "D1 Rashi · D9 Navamsa · Dasha"
        AppScreen.TIME_ANALYSIS -> "Time Analysis" to "Vedic Guru · Muhurat & Panchang"
        AppScreen.DOSHA_LIBRARY -> "Dosha Library" to "Swipe cards · Scroll details"
        AppScreen.MATCH_MAKING -> "Match Making" to "Ashtakoota · Purush & Prakriti"
        AppScreen.BACKTEST -> "Backtest Lab" to "Historical Event Validation"
        else -> "mx_astrobuddy" to ""
    }

    Surface(
        color = AstroColors.Surface,
        tonalElevation = 0.dp,
        shadowElevation = 2.dp,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(modifier = Modifier.statusBarsPadding()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(60.dp)
                    .padding(horizontal = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(onClick = onMenuOrBack) {
                    Icon(
                        imageVector = if (isDashboard) AstroIcons.Menu else AstroIcons.ArrowBack,
                        contentDescription = if (isDashboard) "Open menu" else "Back to Dashboard",
                        tint = if (isDashboard) AstroColors.Ink else AstroColors.Vermilion,
                        modifier = Modifier.size(24.dp),
                    )
                }

                if (isDashboard) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(AstroColors.SurfaceAlt)
                            .border(1.dp, AstroColors.BorderStrong, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.bindsol_logo),
                            contentDescription = "mx_astrobuddy logo",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.size(30.dp),
                        )
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                }

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = title,
                        style = MaterialTheme.typography.titleLarge.copy(fontSize = 20.sp),
                        color = AstroColors.Ink,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (subtitle.isNotEmpty()) {
                        Text(
                            text = subtitle,
                            style = MaterialTheme.typography.bodySmall.copy(fontSize = 11.sp),
                            color = AstroColors.InkMuted,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }

                // EN / Hindi chip
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = if (displayLang == "hi") AstroColors.VermilionSoft else AstroColors.SurfaceAlt,
                    border = BorderStroke(
                        1.dp,
                        if (displayLang == "hi") AstroColors.Vermilion else AstroColors.BorderStrong,
                    ),
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .clickable(role = Role.Button, onClick = onToggleLang),
                ) {
                    Text(
                        text = if (displayLang == "hi") "हिं" else "EN",
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                        color = if (displayLang == "hi") AstroColors.VermilionDark else AstroColors.Ink,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }

                if (showPrint) {
                    IconButton(onClick = onPrint) {
                        Icon(
                            imageVector = AstroIcons.Print,
                            contentDescription = "Print or export PDF",
                            tint = AstroColors.Ink,
                            modifier = Modifier.size(21.dp),
                        )
                    }
                } else if (!isDashboard) {
                    IconButton(onClick = onOpenMenu) {
                        Icon(
                            imageVector = AstroIcons.Menu,
                            contentDescription = "Open menu",
                            tint = AstroColors.Ink,
                            modifier = Modifier.size(22.dp),
                        )
                    }
                }
            }
            HorizontalDivider(thickness = 1.dp, color = AstroColors.Border)
        }
    }
}

@Composable
private fun ProjectMenuDrawer(
    profile: UserProfile?,
    currentScreen: AppScreen,
    displayLang: String,
    canPrint: Boolean,
    onNavigate: (AppScreen) -> Unit,
    onEditProfile: () -> Unit,
    onSelectLang: (String) -> Unit,
    onPrint: () -> Unit,
    onReload: () -> Unit,
    onShowAbout: () -> Unit,
) {
    ModalDrawerSheet(
        drawerContainerColor = AstroColors.Surface,
        drawerContentColor = AstroColors.Ink,
        modifier = Modifier.width(308.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState()),
        ) {
            // Branded Header
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(AstroColors.SurfaceAlt, AstroColors.Parchment),
                        ),
                    )
                    .padding(horizontal = 18.dp, vertical = 20.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Surface(
                        shape = CircleShape,
                        color = AstroColors.Surface,
                        border = BorderStroke(1.5.dp, AstroColors.BorderStrong),
                        shadowElevation = 2.dp,
                        modifier = Modifier.size(58.dp),
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Image(
                                painter = painterResource(id = R.drawable.bindsol_logo),
                                contentDescription = "Bindsol logo",
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.size(50.dp),
                            )
                        }
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = "mx_astrobuddy",
                            fontFamily = FontFamily.Serif,
                            fontWeight = FontWeight.Bold,
                            fontSize = 21.sp,
                            color = AstroColors.Ink,
                        )
                        profile?.let {
                            Text(
                                text = it.name,
                                style = MaterialTheme.typography.bodySmall.copy(
                                    fontWeight = FontWeight.SemiBold,
                                ),
                                color = AstroColors.Vermilion,
                            )
                            Text(
                                text = "${it.date} · ${it.shortPlace}",
                                style = MaterialTheme.typography.bodySmall,
                                color = AstroColors.InkMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }

            HorizontalDivider(thickness = 1.dp, color = AstroColors.Border)

            Text(
                text = "NAVIGATION",
                style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.1.sp),
                color = AstroColors.InkSoft,
                modifier = Modifier.padding(start = 18.dp, top = 14.dp, bottom = 6.dp),
            )

            DrawerNavItem(
                icon = AstroIcons.Home,
                title = "Dashboard",
                subtitle = "Home & all features",
                selected = currentScreen == AppScreen.DASHBOARD,
                onClick = { onNavigate(AppScreen.DASHBOARD) },
            )
            DrawerNavItem(
                icon = AstroIcons.Kundali,
                title = "Kundali",
                subtitle = "D1/D9 chart, Dasha & Doshas",
                selected = currentScreen == AppScreen.KUNDALI,
                onClick = { onNavigate(AppScreen.KUNDALI) },
            )
            DrawerNavItem(
                icon = AstroIcons.Guru,
                title = "Time Analysis",
                subtitle = "Vedic Guru · Muhurat & Panchang",
                selected = currentScreen == AppScreen.TIME_ANALYSIS,
                onClick = { onNavigate(AppScreen.TIME_ANALYSIS) },
            )
            DrawerNavItem(
                icon = AstroIcons.Library,
                title = "Dosha Library",
                subtitle = "Swipe cards · Impacts & Remedies",
                selected = currentScreen == AppScreen.DOSHA_LIBRARY,
                onClick = { onNavigate(AppScreen.DOSHA_LIBRARY) },
            )
            DrawerNavItem(
                icon = AstroIcons.Match,
                title = "Match Making",
                subtitle = "Ashtakoota · Purush & Prakriti",
                selected = currentScreen == AppScreen.MATCH_MAKING,
                onClick = { onNavigate(AppScreen.MATCH_MAKING) },
            )
            DrawerNavItem(
                icon = AstroIcons.Backtest,
                title = "Backtest Lab",
                subtitle = "Historical event validation",
                selected = currentScreen == AppScreen.BACKTEST,
                onClick = { onNavigate(AppScreen.BACKTEST) },
            )

            Spacer(modifier = Modifier.height(8.dp))
            HorizontalDivider(
                thickness = 1.dp,
                color = AstroColors.Border,
                modifier = Modifier.padding(horizontal = 16.dp),
            )

            Text(
                text = "NAMING LANGUAGE",
                style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.1.sp),
                color = AstroColors.InkSoft,
                modifier = Modifier.padding(start = 18.dp, top = 14.dp, bottom = 8.dp),
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(AstroColors.ParchmentSubtle)
                    .border(1.dp, AstroColors.Border, RoundedCornerShape(10.dp))
                    .padding(3.dp),
            ) {
                LanguageSegmentButton(
                    label = "English (EN)",
                    selected = displayLang == "en",
                    onClick = { onSelectLang("en") },
                    modifier = Modifier.weight(1f),
                )
                LanguageSegmentButton(
                    label = "Hindi (हिंदी)",
                    selected = displayLang == "hi",
                    onClick = { onSelectLang("hi") },
                    modifier = Modifier.weight(1f),
                )
            }

            Spacer(modifier = Modifier.height(12.dp))
            Text(
                text = "PROFILE & TOOLS",
                style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.1.sp),
                color = AstroColors.InkSoft,
                modifier = Modifier.padding(start = 18.dp, bottom = 4.dp),
            )

            DrawerActionRow(icon = AstroIcons.Edit, label = "Edit Birth Details", onClick = onEditProfile)
            if (canPrint) {
                DrawerActionRow(icon = AstroIcons.Print, label = "Print / Save as PDF", onClick = onPrint)
            }
            DrawerActionRow(icon = AstroIcons.Refresh, label = "Reload Astro Engine", onClick = onReload)
            DrawerActionRow(icon = AstroIcons.Info, label = "About mx_astrobuddy", onClick = onShowAbout)

            Spacer(modifier = Modifier.weight(1f))
            Text(
                text = "v${BuildConfig.VERSION_NAME} · Android 9+ · Bindsol",
                style = MaterialTheme.typography.bodySmall.copy(fontSize = 11.sp),
                color = AstroColors.InkSoft,
                modifier = Modifier.padding(horizontal = 18.dp, vertical = 14.dp),
            )
        }
    }
}

@Composable
private fun DrawerNavItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = if (selected) AstroColors.VermilionSoft else Color.Transparent,
        border = if (selected) BorderStroke(1.dp, AstroColors.Vermilion.copy(alpha = 0.25f)) else null,
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 2.dp)
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (selected) AstroColors.Vermilion else AstroColors.InkMuted,
                modifier = Modifier.size(20.dp),
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.SemiBold,
                    ),
                    color = if (selected) AstroColors.VermilionDark else AstroColors.Ink,
                )
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = AstroColors.InkMuted,
                )
            }
        }
    }
}

@Composable
private fun LanguageSegmentButton(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = if (selected) AstroColors.Surface else Color.Transparent,
        shadowElevation = if (selected) 1.dp else 0.dp,
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .clickable(role = Role.RadioButton, onClick = onClick),
    ) {
        Box(
            modifier = Modifier.padding(vertical = 8.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium.copy(
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                ),
                color = if (selected) AstroColors.VermilionDark else AstroColors.InkMuted,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun DrawerActionRow(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 2.dp)
            .clip(RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = AstroColors.InkMuted,
            modifier = Modifier.size(19.dp),
        )
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
            color = AstroColors.Ink,
        )
    }
}

@Composable
private fun BrandedSplashOverlay() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    colors = listOf(AstroColors.Surface, AstroColors.Parchment, AstroColors.ParchmentSubtle),
                ),
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(32.dp),
        ) {
            Surface(
                shape = CircleShape,
                color = AstroColors.Surface,
                border = BorderStroke(2.dp, AstroColors.BorderStrong),
                shadowElevation = 8.dp,
                modifier = Modifier.size(144.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Image(
                        painter = painterResource(id = R.drawable.bindsol_logo),
                        contentDescription = "mx_astrobuddy",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.size(124.dp),
                    )
                }
            }
            Spacer(modifier = Modifier.height(22.dp))
            Text(
                text = "mx_astrobuddy",
                fontFamily = FontFamily.Serif,
                fontWeight = FontWeight.Bold,
                fontSize = 30.sp,
                color = AstroColors.Ink,
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Personal Kundali · Time Analysis · Dosha",
                style = MaterialTheme.typography.bodyMedium,
                color = AstroColors.InkMuted,
            )
        }
    }
}

@Composable
private fun AboutAppDialog(onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = AstroColors.Surface,
        shape = RoundedCornerShape(16.dp),
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(
                    painter = painterResource(id = R.drawable.bindsol_logo),
                    contentDescription = "Bindsol",
                    modifier = Modifier.size(38.dp),
                )
                Spacer(modifier = Modifier.width(10.dp))
                Column {
                    Text(
                        text = "mx_astrobuddy",
                        fontFamily = FontFamily.Serif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                        color = AstroColors.Ink,
                    )
                    Text(
                        text = "Version ${BuildConfig.VERSION_NAME}",
                        style = MaterialTheme.typography.bodySmall,
                        color = AstroColors.InkMuted,
                    )
                }
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "Single-user VedicAstro mobile app powered by the offline VSOP87 / ELP2000 planetary ephemeris.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = AstroColors.Ink,
                )
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = AstroColors.SurfaceAlt,
                    border = BorderStroke(1.dp, AstroColors.Border),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text("• Zodiac: Sidereal (Whole-Sign houses)", style = MaterialTheme.typography.bodySmall, color = AstroColors.Ink)
                        Text("• Ayanamsha: Lahiri default (KP & Raman)", style = MaterialTheme.typography.bodySmall, color = AstroColors.Ink)
                        Text("• Nodes: Mean default (True selectable)", style = MaterialTheme.typography.bodySmall, color = AstroColors.Ink)
                        Text("• Compatibility: Android 9 (API 28) – Latest", style = MaterialTheme.typography.bodySmall, color = AstroColors.Ink)
                        Text("• Running on: Android API ${Build.VERSION.SDK_INT}", style = MaterialTheme.typography.bodySmall, color = AstroColors.VermilionDark)
                    }
                }
                Text(
                    text = "Your birth profile stays stored locally on this device.",
                    style = MaterialTheme.typography.bodySmall,
                    color = AstroColors.InkMuted,
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Close", fontWeight = FontWeight.SemiBold, color = AstroColors.Vermilion)
            }
        },
    )
}
