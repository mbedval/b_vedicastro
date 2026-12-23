package com.bindsol.mx_astrobuddy

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

data class CityOption(
    val name: String,
    val label: String,
    val latitude: Double,
    val longitude: Double,
    val timezone: String,
)

data class CitySearchResult(
    val cities: List<CityOption>,
    val isOnline: Boolean,
)

object CityRepository {
    @Volatile
    private var cachedOffline: List<CityOption>? = null

    fun loadOfflineCities(context: Context): List<CityOption> {
        cachedOffline?.let { return it }
        val loaded = runCatching {
            val raw = context.assets.open("cities.json").bufferedReader().use { it.readText() }
            val arr = JSONArray(raw)
            buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    val obj = arr.getJSONObject(i)
                    add(
                        CityOption(
                            name = obj.optString("name"),
                            label = obj.optString("label"),
                            latitude = obj.optDouble("latitude"),
                            longitude = obj.optDouble("longitude"),
                            timezone = obj.optString("timezone", "Asia/Kolkata"),
                        ),
                    )
                }
            }
        }.getOrDefault(emptyList())
        cachedOffline = loaded
        return loaded
    }

    fun filterOffline(context: Context, query: String, limit: Int = 10): List<CityOption> {
        val all = loadOfflineCities(context)
        val q = query.trim().lowercase()
        if (q.isEmpty()) return all.take(limit)
        return all.filter {
            it.label.lowercase().contains(q) || it.name.lowercase().contains(q)
        }.take(limit)
    }

    /**
     * Searches worldwide cities via Open-Meteo Geocoding API and falls back cleanly
     * to the bundled offline list if there is no network connection.
     */
    suspend fun search(context: Context, query: String): CitySearchResult =
        withContext(Dispatchers.IO) {
            val trimmed = query.trim()
            if (trimmed.length < 2) {
                return@withContext CitySearchResult(filterOffline(context, trimmed, 10), false)
            }

            val online = runCatching {
                val encoded = URLEncoder.encode(trimmed, "UTF-8")
                val url = URL("https://geocoding-api.open-meteo.com/v1/search?name=$encoded&count=10&language=en&format=json")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    connectTimeout = 4500
                    readTimeout = 4500
                    requestMethod = "GET"
                }
                try {
                    if (conn.responseCode != HttpURLConnection.HTTP_OK) return@runCatching emptyList()
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val results = JSONObject(body).optJSONArray("results") ?: return@runCatching emptyList()
                    buildList {
                        for (i in 0 until results.length()) {
                            val r = results.getJSONObject(i)
                            val tz = r.optString("timezone", "")
                            if (tz.isBlank()) continue
                            val name = r.optString("name")
                            val admin = r.optString("admin1", "")
                            val country = r.optString("country", "")
                            val parts = listOf(name, admin, country).filter { it.isNotBlank() }
                            add(
                                CityOption(
                                    name = name,
                                    label = parts.joinToString(", "),
                                    latitude = r.optDouble("latitude"),
                                    longitude = r.optDouble("longitude"),
                                    timezone = tz,
                                ),
                            )
                        }
                    }
                } finally {
                    conn.disconnect()
                }
            }.getOrDefault(emptyList())

            if (online.isNotEmpty()) {
                CitySearchResult(online, true)
            } else {
                CitySearchResult(filterOffline(context, trimmed, 10), false)
            }
        }
}
