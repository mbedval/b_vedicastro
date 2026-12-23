package com.bindsol.mx_astrobuddy

import android.content.Context
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.bindsol.mx_astrobuddy.ui.AstroBuddyApp
import com.bindsol.mx_astrobuddy.ui.theme.AstroBuddyTheme

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        // Consistent light parchment status & navigation bars across Android 9 (API 28) → latest (API 37+)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.light(
                scrim = android.graphics.Color.TRANSPARENT,
                darkScrim = android.graphics.Color.TRANSPARENT,
            ),
            navigationBarStyle = SystemBarStyle.light(
                scrim = android.graphics.Color.TRANSPARENT,
                darkScrim = android.graphics.Color.TRANSPARENT,
            ),
        )
        super.onCreate(savedInstanceState)

        setContent {
            AstroBuddyTheme {
                AstroBuddyApp(
                    onPrintWebView = { webView, jobName -> printWebViewContent(webView, jobName) },
                )
            }
        }
    }

    private fun printWebViewContent(webView: WebView, jobName: String) {
        val printManager = getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
        val adapter = webView.createPrintDocumentAdapter(jobName)
        printManager.print(jobName, adapter, PrintAttributes.Builder().build())
    }
}
