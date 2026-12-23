# mx_astrobuddy (Android)

Standalone Android subproject for **VedicAstro**, supporting **Android 9 (Pie, API 28)** through the **latest Android release (API 37 / Android 17)**.

## Features

- **Branded Experience**: Uses `bindsol.png` from the main workspace for adaptive/legacy launcher icons, splash screen, top bar emblem, drawer menu header, and About dialog.
- **Project Menu & Navigation**: Material 3 Navigation Drawer + thumb-friendly Bottom Navigation Bar giving instant access to all 5 modules:
  - **Kundali** — D1 Rashi & D9 Navamsa charts, planet table, Vimshottari Dasha & 15 classical Doshas
  - **Vedic Guru** — Daily Panchang, Muhurat windows, Navatara & remedy schedule
  - **Match Making** — 36-point Ashtakoota (Purush & Prakriti), dosha compatibility & side-by-side charts
  - **Backtest Lab** — Historical event validation against classical timing rules
  - **Dosha Library** — Classical rules, Bhanga cancellations & traditional remedies
- **Offline Sidereal Engine**: Bundles the compiled VedicAstro engine (VSOP87/ELP2000 ephemeris via `astronomy-engine`) inside `app/src/main/assets/web/` and serves it locally via `LocalAssetHandler` (`https://mxastrobuddy.local/`).
- **Quick Controls**: Live `EN` / `Hindi` naming toggle and native Android `PrintManager` PDF export.
- **Modern Android Compatibility**: Proper edge-to-edge layout with window insets, light system bars, safe path handling, and hardware back navigation from Android 9 (API 28) through Android 17 (API 37).

## Project Structure

- `sync-web.ps1` — Rebuilds the parent VedicAstro web app into `app/src/main/assets/web/` without modifying the parent app.
- `app/src/main/assets/mobile-bridge.{css,js}` — Mobile spacing/touch polish and native Android bridge.
- `app/src/main/java/com/bindsol/mx_astrobuddy/` — Kotlin + Jetpack Compose + Material 3 source files.

## Updating the Embedded Engine

Whenever you change `src/` in the parent `b_vedicastro` repository, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\sync-web.ps1
```

## Building the APK

Open `mx_astrobuddy` in Android Studio, or build from command line with Gradle 9.1+:

```powershell
gradle assembleDebug
```

The debug APK is generated at `app/build/outputs/apk/debug/app-debug.apk`.
