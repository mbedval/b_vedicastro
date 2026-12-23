package com.bindsol.mx_astrobuddy

import android.content.Context
import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream
import java.io.IOException
import java.util.Locale

/**
 * Serves bundled offline VedicAstro assets over a secure synthetic HTTPS origin
 * so ES modules, JSON datasets, and localStorage work identically to production
 * on Android 9 (API 28) through the latest Android versions with zero external
 * dependencies.
 */
object LocalAssetHandler {
    const val APP_HOST = "mxastrobuddy.local"
    const val START_URL = "https://$APP_HOST/"

    private val SECURITY_HEADERS = mapOf(
        "Cache-Control" to "no-cache",
        "X-Content-Type-Options" to "nosniff",
    )

    fun isAppHost(uri: Uri?): Boolean =
        uri != null &&
            uri.scheme.equals("https", ignoreCase = true) &&
            uri.host.equals(APP_HOST, ignoreCase = true)

    fun intercept(context: Context, uri: Uri): WebResourceResponse {
        val rawPath = uri.path?.trimStart('/').orEmpty()
        val assetPath = when {
            rawPath.isEmpty() -> "web/index.html"
            rawPath == "mobile-bridge.css" -> "mobile-bridge.css"
            rawPath == "mobile-bridge.js" -> "mobile-bridge.js"
            else -> "web/$rawPath"
        }

        // Reject path traversal attempts
        if (assetPath.contains("..") || assetPath.contains("\\")) {
            return notFound("Invalid path")
        }

        return try {
            val stream = context.assets.open(assetPath)
            val mimeType = detectMimeType(assetPath)
            WebResourceResponse(
                mimeType,
                if (isTextMime(mimeType)) "UTF-8" else null,
                200,
                "OK",
                SECURITY_HEADERS,
                stream,
            )
        } catch (_: IOException) {
            // SPA fallback only for extension-less routes
            val lastSegment = rawPath.substringAfterLast('/')
            if (!lastSegment.contains('.')) {
                try {
                    val indexStream = context.assets.open("web/index.html")
                    WebResourceResponse(
                        "text/html",
                        "UTF-8",
                        200,
                        "OK",
                        SECURITY_HEADERS,
                        indexStream,
                    )
                } catch (_: IOException) {
                    notFound("App bundle missing")
                }
            } else {
                notFound("Asset not found: $rawPath")
            }
        }
    }

    private fun notFound(message: String): WebResourceResponse =
        WebResourceResponse(
            "text/plain",
            "UTF-8",
            404,
            "Not Found",
            SECURITY_HEADERS,
            ByteArrayInputStream(message.toByteArray(Charsets.UTF_8)),
        )

    private fun detectMimeType(path: String): String =
        when (path.substringAfterLast('.', "").lowercase(Locale.US)) {
            "html", "htm" -> "text/html"
            "js", "mjs" -> "application/javascript"
            "css" -> "text/css"
            "json" -> "application/json"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "ico" -> "image/x-icon"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "ttf" -> "font/ttf"
            "wasm" -> "application/wasm"
            "txt", "map" -> "text/plain"
            else -> "application/octet-stream"
        }

    private fun isTextMime(mime: String): Boolean =
        mime.startsWith("text/") ||
            mime == "application/javascript" ||
            mime == "application/json" ||
            mime == "image/svg+xml"
}
