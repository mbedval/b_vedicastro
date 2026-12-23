package com.bindsol.mx_astrobuddy

/**
 * Modules available in mx_astrobuddy, aligned with the VedicAstro engine.
 */
enum class AstroModule(
    val key: String,
    val title: String,
    val shortLabel: String,
    val subtitle: String,
    val description: String,
) {
    KUNDALI(
        key = "kundali",
        title = "Kundali",
        shortLabel = "Kundali",
        subtitle = "D1 Rashi · D9 Navamsa · Dasha",
        description = "View Lagna & Navamsa charts, planet table, Vimshottari Dasha & active doshas.",
    ),
    GURU(
        key = "guru",
        title = "Time Analysis",
        shortLabel = "Time",
        subtitle = "Vedic Guru · Muhurat & Panchang",
        description = "Daily Nakshatra guidance, Panchang windows, Navatara & remedy schedule.",
    ),
    LIBRARY(
        key = "library",
        title = "Dosha Library",
        shortLabel = "Dosha",
        subtitle = "Swipe cards · Impacts & Remedies",
        description = "Swipe left/right through dosha cards with key impacts, cancellations & remedies.",
    ),
    MATCH(
        key = "match",
        title = "Match Making",
        shortLabel = "Match",
        subtitle = "Ashtakoota · Purush & Prakriti",
        description = "36-point Guna Milan, dosha compatibility & side-by-side couple charts.",
    ),
    BACKTEST(
        key = "backtest",
        title = "Backtest Lab",
        shortLabel = "Backtest",
        subtitle = "Historical Event Validation",
        description = "Test classical timing & dasha hypotheses against dated life events.",
    );

    companion object {
        fun fromKey(key: String?): AstroModule =
            entries.firstOrNull { it.key == key } ?: KUNDALI
    }
}
