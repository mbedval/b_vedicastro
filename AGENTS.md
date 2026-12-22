# VedicAstro Workspace Guidelines

These rules apply to all features, modules, and refactors in this repository so the app stays visually cohesive, astronomically accurate, and easy to extend.

## 1. Design System & Visual Consistency

Every new module or view must reuse the existing warm parchment, antique gold, deep indigo, and vermilion aesthetic defined in `src/index.css`:

- **Colors (use CSS custom properties — do not hardcode mismatched themes):**
  - Canvas background: `--bg` (`#f6f0e4`), subtle surface tint: `--bg-subtle` (`#efe6d5`)
  - Cards: `--surface` (`#fffdf8`), nested boxes/headers: `--surface-alt` (`#faf4e8`)
  - Borders: `--border` (`#dfd1b8`), stronger dividers/inputs: `--border-strong` (`#c8b28e`)
  - Typography colors: `--ink` (`#1e1b33`), `--ink-muted` (`#5d5669`), `--ink-soft` (`#7f778a`)
  - Primary accent: `--accent` (`#9a3412`), hover: `--accent-hover` (`#7c2d12`), soft tint: `--accent-soft` (`#f5e4d7`)
  - Semantic status badges:
    - Positive / Friendly / Matched / Exalted: `--green` (`#166534`) on `--green-soft` (`#e2f5e9`)
    - Neutral / Partial / Own Sign: `--gold` (`#a16207`) on `--gold-soft` (`#fbf0d3`)
    - Caution / Unfriendly / Not Matched / Dosha / Debilitated: `--red` (`#991b1b`) on `--red-soft` (`#fce8e6`)
- **Typography:**
  - Display headings & module/section titles: `--font-display` (`'Cormorant Garamond', Georgia, serif`)
  - Body text, forms, tables, and badges: `--font-sans` (`'Inter', ...`)
  - Degrees, coordinates, Julian Days, scores, and numeric columns: `--font-mono` (`'JetBrains Mono', ...`) with `tabular-nums`
- **Component & Layout Patterns:**
  - Card radius `--radius` (`14px`), inner controls `--radius-sm` (`9px`), elevation `--shadow`.
  - Use segmented controls (`.segmented` / `.seg-btn`) for module tabs, chart style toggles, and binary options.
  - Primary actions use the vermilion gradient `.submit-btn`; secondary actions use `.secondary-btn` or `.link-button`.
  - Data tables should follow the `.table-card` + `.table-scroll` + `.planet-table` pattern: uppercase tracked column headers, subtle horizontal dividers, hover row highlighting (`.is-highlighted`), and rounded pill badges (`.badge`).
  - Keep layouts responsive across desktop, tablet, and mobile, and mark interactive-only chrome with `.no-print` so `@media print` reports stay clean.
  - Reuse shared components (such as `BirthForm`, `NorthIndianChart`, `SouthIndianChart`) instead of duplicating birth-entry or chart-rendering logic.

## 2. Terminology & Role Labeling

- When referring to complementary roles in matchmaking, compatibility, or couple-based modules, use **`Purush`** and **`Prakriti`** (instead of *Groom/Bride*, *Male/Female*, or *Partner 1/Partner 2*).
- Always provide a **radio button** control (following the `.segmented` / `.seg-btn` pattern with `role="radiogroup"` / `role="radio"`, keeping the pair mutually exclusive so one is always `Purush` and the other is `Prakriti`) to mark who is `Purush` and who is `Prakriti`.
- Direction-sensitive Ashtakoota calculations (such as Varna, Gana, and Vashya) must always pass the designated `Purush` chart first and `Prakriti` chart second, regardless of card order.

## 3. Astronomical & Vedic Calculation Architecture

- Keep all astronomical and astrological math pure and framework-free inside `src/astro/` (no React imports inside `src/astro/`).
- Default conventions:
  - Zodiac: Sidereal
  - Ayanamsha: Lahiri (Chitrapaksha) default, with KP (Krishnamurti) and B.V. Raman selectable
  - Lunar Nodes: Mean Rahu/Ketu default, with True osculating node selectable
  - House System: Whole-Sign houses
- Every time-based calculation must go through `localDateTimeToUtc()` in `src/astro/timezone.ts` to handle IANA timezones and historical DST transitions properly.
- Every new calculation module in `src/astro/` must include Vitest unit tests (`*.test.ts`) verifying canonical reference cases and edge cases (boundaries, symmetry, cancellations, invalid inputs).

## 4. Verification Before Finishing

- Run `npm.cmd test` and `npm.cmd run build` (TypeScript strict check + Vite bundle) and ensure both exit cleanly with zero errors.
