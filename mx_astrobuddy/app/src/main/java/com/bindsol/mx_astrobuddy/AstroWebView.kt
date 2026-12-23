package com.bindsol.mx_astrobuddy

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

/**
 * Callback bridge invoked from JavaScript inside the bundled VedicAstro engine.
 */
class AstroJsBridge(
    private val onStateChanged: (moduleKey: String, lang: String) -> Unit,
    private val onPrintRequested: (moduleKey: String) -> Unit,
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun onStateChanged(moduleKey: String?, lang: String?) {
        val safeModule = moduleKey ?: "kundali"
        val safeLang = if (lang == "hi") "hi" else "en"
        mainHandler.post { onStateChanged(safeModule, safeLang) }
    }

    @JavascriptInterface
    fun printPage(moduleKey: String?) {
        val safeModule = moduleKey ?: "kundali"
        mainHandler.post { onPrintRequested(safeModule) }
    }
}

/**
 * Creates a securely configured, smoothly scrollable offline WebView hosting the VedicAstro engine.
 */
@SuppressLint("SetJavaScriptEnabled")
fun createAstroWebView(
    context: Context,
    onProgressChanged: (Int) -> Unit,
    onPageReady: () -> Unit,
    onStateChanged: (AstroModule, String) -> Unit,
    onPrintRequested: (AstroModule) -> Unit,
): WebView {
    return WebView(context).apply {
        setBackgroundColor(Color.parseColor("#F6F0E4"))
        // Keep vertical scrollbar enabled & responsive for long charts/tables
        isVerticalScrollBarEnabled = true
        isHorizontalScrollBarEnabled = false
        isScrollbarFadingEnabled = true
        isFocusable = true
        isFocusableInTouchMode = true
        overScrollMode = WebView.OVER_SCROLL_IF_CONTENT_SCROLLS

        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            useWideViewPort = true
            loadWithOverviewMode = true
            textZoom = 100
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            setSupportMultipleWindows(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        addJavascriptInterface(
            AstroJsBridge(
                onStateChanged = { modKey, lang ->
                    onStateChanged(AstroModule.fromKey(modKey), lang)
                },
                onPrintRequested = { modKey ->
                    onPrintRequested(AstroModule.fromKey(modKey))
                },
            ),
            "MxNative",
        )

        webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                onProgressChanged(newProgress)
            }
        }

        webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest,
            ): WebResourceResponse? {
                return if (LocalAssetHandler.isAppHost(request.url)) {
                    LocalAssetHandler.intercept(context, request.url)
                } else {
                    super.shouldInterceptRequest(view, request)
                }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest,
            ): Boolean {
                val uri = request.url ?: return false
                if (LocalAssetHandler.isAppHost(uri)) {
                    return false
                }
                if (uri.scheme == "https" || uri.scheme == "http") {
                    runCatching {
                        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        context.startActivity(intent)
                    }
                    return true
                }
                return true
            }

            override fun onPageFinished(view: WebView, url: String?) {
                super.onPageFinished(view, url)
                view.evaluateJavascript(
                    "(function(){ if(document.body){ document.body.classList.add('mx-native-shell','mx-single-user'); } if(window.mxAstroBridge){ window.mxAstroBridge.notifyNative(); } })();",
                    null,
                )
                onPageReady()
            }
        }

        loadUrl(LocalAssetHandler.START_URL)
    }
}

fun WebView.applyUserProfileAndOpen(profile: UserProfile, module: AstroModule) {
    val json = profile.toJson().toString()
    evaluateJavascript(
        "window.mxAstroBridge && window.mxAstroBridge.applyProfileAndOpen($json, '${module.key}');",
        null,
    )
}

fun WebView.selectAstroModule(module: AstroModule) {
    evaluateJavascript(
        "window.mxAstroBridge && window.mxAstroBridge.setModule('${module.key}');",
        null,
    )
}

fun WebView.selectDisplayLang(lang: String) {
    val safe = if (lang == "hi") "hi" else "en"
    evaluateJavascript(
        "window.mxAstroBridge && window.mxAstroBridge.setLang('$safe');",
        null,
    )
}
