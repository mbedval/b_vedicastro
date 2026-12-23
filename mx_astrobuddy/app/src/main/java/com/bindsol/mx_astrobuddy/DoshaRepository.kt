package com.bindsol.mx_astrobuddy

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class DoshaImpact(
    val domain: String,
    val text: String,
)

data class DoshaCancellation(
    val ruleTitle: String,
    val ruleDetail: String,
)

data class DoshaRemedy(
    val type: String,
    val title: String,
    val description: String,
    val timing: String?,
    val mantraText: String?,
    val cautionNote: String?,
)

data class DoshaEntry(
    val id: String,
    val name: String,
    val sanskritName: String,
    val category: String,
    val severityDefault: String,
    val primaryPlanets: List<String>,
    val shortSummary: String,
    val formationRule: String,
    val classicalContext: String,
    val modernPerspective: String,
    val lifeAreas: List<String>,
    val impacts: List<DoshaImpact>,
    val cancellations: List<DoshaCancellation>,
    val remedies: List<DoshaRemedy>,
)

object DoshaRepository {
    @Volatile
    private var cached: List<DoshaEntry>? = null

    fun loadAll(context: Context): List<DoshaEntry> {
        cached?.let { return it }
        val entries = runCatching {
            val raw = context.assets.open("doshaKnowledge.json").bufferedReader().use { it.readText() }
            val root = JSONObject(raw)
            val arr = root.optJSONArray("doshas") ?: JSONArray()
            buildList(arr.length()) {
                for (i in 0 until arr.length()) {
                    add(parseEntry(arr.getJSONObject(i)))
                }
            }
        }.getOrDefault(emptyList())
        cached = entries
        return entries
    }

    private fun parseEntry(obj: JSONObject): DoshaEntry {
        val impactsArr = obj.optJSONArray("impacts") ?: JSONArray()
        val impacts = buildList(impactsArr.length()) {
            for (i in 0 until impactsArr.length()) {
                val it = impactsArr.getJSONObject(i)
                add(DoshaImpact(it.optString("domain"), it.optString("text")))
            }
        }

        val cancelArr = obj.optJSONArray("cancellations") ?: JSONArray()
        val cancellations = buildList(cancelArr.length()) {
            for (i in 0 until cancelArr.length()) {
                val it = cancelArr.getJSONObject(i)
                add(DoshaCancellation(it.optString("ruleTitle"), it.optString("ruleDetail")))
            }
        }

        val remArr = obj.optJSONArray("remedies") ?: JSONArray()
        val remedies = buildList(remArr.length()) {
            for (i in 0 until remArr.length()) {
                val it = remArr.getJSONObject(i)
                add(
                    DoshaRemedy(
                        type = it.optString("type", "lifestyle"),
                        title = it.optString("title"),
                        description = it.optString("description"),
                        timing = it.optStringOrNull("timing"),
                        mantraText = it.optStringOrNull("mantraText"),
                        cautionNote = it.optStringOrNull("cautionNote"),
                    ),
                )
            }
        }

        return DoshaEntry(
            id = obj.optString("id"),
            name = obj.optString("name"),
            sanskritName = obj.optString("sanskritName"),
            category = obj.optString("category"),
            severityDefault = obj.optString("severityDefault", "moderate"),
            primaryPlanets = obj.optJSONArray("primaryPlanets").toStringList(),
            shortSummary = obj.optString("shortSummary"),
            formationRule = obj.optString("formationRule"),
            classicalContext = obj.optString("classicalContext"),
            modernPerspective = obj.optString("modernPerspective"),
            lifeAreas = obj.optJSONArray("lifeAreas").toStringList(),
            impacts = impacts,
            cancellations = cancellations,
            remedies = remedies,
        )
    }

    private fun JSONObject.optStringOrNull(key: String): String? {
        if (!has(key) || isNull(key)) return null
        return optString(key).takeIf { it.isNotBlank() && it != "null" }
    }

    private fun JSONArray?.toStringList(): List<String> {
        if (this == null) return emptyList()
        return buildList(length()) {
            for (i in 0 until length()) {
                val s = optString(i)
                if (s.isNotBlank()) add(s)
            }
        }
    }
}
