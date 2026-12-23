package com.bindsol.mx_astrobuddy

import android.content.Context
import org.json.JSONObject

/**
 * Single-user birth profile stored locally on the device.
 */
data class UserProfile(
    val name: String,
    val date: String,       // YYYY-MM-DD
    val time: String,       // HH:mm:ss (24h)
    val placeLabel: String,
    val latitude: Double,
    val longitude: Double,
    val timezone: String,
    val ayanamsha: String,  // "lahiri" | "kp" | "raman"
    val nodeType: String = "mean",
) {
    val shortPlace: String
        get() = placeLabel.substringBefore(',').trim().ifEmpty { placeLabel }

    val displayTime: String
        get() = if (time.length >= 5) time.substring(0, 5) else time

    val ayanamshaLabel: String
        get() = AyanamshaOption.fromId(ayanamsha).label

    fun toJson(): JSONObject = JSONObject().apply {
        put("name", name.trim())
        put("date", date)
        put("time", if (time.length == 5) "$time:00" else time)
        put("placeLabel", placeLabel)
        put("latitude", latitude)
        put("longitude", longitude)
        put("timezone", timezone)
        put("ayanamsha", ayanamsha)
        put("nodeType", nodeType)
    }

    companion object {
        fun fromJson(json: JSONObject): UserProfile = UserProfile(
            name = json.optString("name", ""),
            date = json.optString("date", "1995-05-15"),
            time = json.optString("time", "08:30:00"),
            placeLabel = json.optString("placeLabel", "New Delhi, Delhi, India"),
            latitude = json.optDouble("latitude", 28.6139),
            longitude = json.optDouble("longitude", 77.209),
            timezone = json.optString("timezone", "Asia/Kolkata"),
            ayanamsha = json.optString("ayanamsha", "lahiri"),
            nodeType = json.optString("nodeType", "mean"),
        )
    }
}

enum class AyanamshaOption(val id: String, val label: String, val shortNote: String) {
    LAHIRI("lahiri", "Lahiri (Chitrapaksha)", "Standard Vedic default"),
    KP("kp", "KP (Krishnamurti)", "Krishnamurti Paddhati"),
    RAMAN("raman", "B.V. Raman", "Raman traditional");

    companion object {
        fun fromId(id: String?): AyanamshaOption =
            entries.firstOrNull { it.id == id } ?: LAHIRI
    }
}

object UserProfileStore {
    private const val PREFS_NAME = "mx_astrobuddy_prefs"
    private const val KEY_PROFILE = "single_user_profile_v1"
    private const val KEY_LANG = "display_lang_v1"

    fun load(context: Context): UserProfile? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_PROFILE, null) ?: return null
        return runCatching { UserProfile.fromJson(JSONObject(raw)) }.getOrNull()
    }

    fun save(context: Context, profile: UserProfile) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_PROFILE, profile.toJson().toString()).apply()
    }

    fun clear(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().remove(KEY_PROFILE).apply()
    }

    fun loadLang(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return if (prefs.getString(KEY_LANG, "en") == "hi") "hi" else "en"
    }

    fun saveLang(context: Context, lang: String) {
        val safe = if (lang == "hi") "hi" else "en"
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_LANG, safe).apply()
    }
}
