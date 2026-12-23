# Preserve JavaScript bridge methods exposed to the bundled VedicAstro WebView
-keepattributes JavascriptInterface
-keepclassmembers class com.bindsol.mx_astrobuddy.AstroJsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
