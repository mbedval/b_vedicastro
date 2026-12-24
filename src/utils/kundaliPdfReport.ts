import { runBacktest } from '../astro/backtest';
import type { PhaseRating } from '../astro/backtest';
import { computeVimshottariDasha } from '../astro/dasha';
import { analyzeNatalDoshas } from '../astro/doshas';
import {
  addDaysToDateStr,
  buildPersonalNavatara,
  computeDailyTiming,
  computeNakshatraPlanetCompatibility,
  DOMAIN_META,
  FOCUS_DOMAIN_ORDER,
} from '../astro/nakshatraTiming';
import type { DailyTimingReport } from '../astro/nakshatraTiming';
import {
  formatPlanetAbbr,
  formatPlanetName,
  formatProfileName,
  formatSignName,
} from '../astro/naming';
import type { DisplayLang } from '../astro/naming';
import { computeNavamsaChart } from '../astro/navamsa';
import { buildRemedySchedule } from '../astro/remedySchedule';
import { PLANET_PRACTICES } from '../astro/starPlanetExplorer';
import type { GrahaId, KundaliChart } from '../astro/types';
import { computeYearAnalysis } from '../astro/yearAnalysis';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function fmtCoords(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}

function pillHtml(label: string, tone: 'good' | 'mid' | 'bad'): string {
  return `<span class="pill pill-${tone}">${esc(label)}</span>`;
}

function ratingColor(rating: PhaseRating): string {
  switch (rating) {
    case 'great': return '#166534';
    case 'good':  return '#4d7c4f';
    case 'mixed': return '#ca9a2e';
    case 'bad':   return '#c2590a';
    case 'worst': return '#991b1b';
  }
}

function ratingPillTone(rating: PhaseRating): 'good' | 'mid' | 'bad' {
  if (rating === 'great' || rating === 'good') return 'good';
  if (rating === 'mixed') return 'mid';
  return 'bad';
}

function zoneCellClass(score: number): string {
  if (score >= 78) return 'hm-peak';
  if (score >= 60) return 'hm-supp';
  if (score >= 42) return 'hm-neut';
  return 'hm-caut';
}

/**
 * Generates a crisp inline SVG North-Indian Diamond chart for A4 PDF printing.
 */
function renderNorthIndianSvg(chart: KundaliChart, title: string, lang: DisplayLang): string {
  // House text anchor coordinates on 300×300 square diamond
  const pos: Record<number, { x: number; y: number; sx: number; sy: number }> = {
    1:  { x: 150, y: 78,  sx: 150, sy: 126 },
    2:  { x: 76,  y: 38,  sx: 76,  sy: 66 },
    3:  { x: 36,  y: 78,  sx: 64,  sy: 78 },
    4:  { x: 76,  y: 152, sx: 126, sy: 152 },
    5:  { x: 36,  y: 226, sx: 64,  sy: 226 },
    6:  { x: 76,  y: 266, sx: 76,  sy: 240 },
    7:  { x: 150, y: 226, sx: 150, sy: 178 },
    8:  { x: 224, y: 266, sx: 224, sy: 240 },
    9:  { x: 264, y: 226, sx: 236, sy: 226 },
    10: { x: 224, y: 152, sx: 174, sy: 152 },
    11: { x: 264, y: 78,  sx: 236, sy: 78 },
    12: { x: 224, y: 38,  sx: 224, sy: 66 },
  };

  const houseMarkup = chart.houses
    .map((h) => {
      const c = pos[h.house];
      const planets = h.planets
        .map((pl) => `${formatPlanetAbbr(pl.id, lang)}${pl.isRetrograde && pl.id !== 'Rahu' && pl.id !== 'Ketu' ? '*' : ''}`)
        .join(' ');
      return `
        <text x="${c.sx}" y="${c.sy}" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700" fill="#9a3412">${h.signNumber}</text>
        ${planets ? `<text x="${c.x}" y="${c.y}" text-anchor="middle" dominant-baseline="central" font-size="9.2" font-weight="700" fill="#1e1b33">${esc(planets)}</text>` : ''}
      `;
    })
    .join('');

  return `
    <div class="svg-chart-box">
      <div class="svg-chart-title">${esc(title)}</div>
      <svg viewBox="0 0 300 300" width="232" height="232" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:0 auto;">
        <rect x="3" y="3" width="294" height="294" fill="#fffdf8" stroke="#9a3412" stroke-width="2" rx="3"/>
        <line x1="3" y1="3" x2="297" y2="297" stroke="#c8b28e" stroke-width="1.2"/>
        <line x1="297" y1="3" x2="3" y2="297" stroke="#c8b28e" stroke-width="1.2"/>
        <polygon points="150,3 297,150 150,297 3,150" fill="none" stroke="#9a3412" stroke-width="1.4"/>
        ${houseMarkup}
      </svg>
    </div>
  `;
}

function pdfStyles(): string {
  return `
    @page { size: A4 portrait; margin: 11mm 12mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0;
      background: #e9e2d4; color: #1e1b33;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      font-size: 8.8pt; line-height: 1.38;
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .toolbar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 20px; background: #1e1b33; color: #fffdf8;
      box-shadow: 0 3px 12px rgba(0,0,0,0.22);
    }
    .toolbar-title { font-size: 13px; font-weight: 600; }
    .tb-btn {
      border: 1px solid #c8b28e; background: #fffdf8; color: #1e1b33;
      border-radius: 6px; padding: 6px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    .tb-btn-primary { background: #9a3412; border-color: #9a3412; color: #fffdf8; }
    .sheet {
      width: 210mm; min-height: 297mm; margin: 12px auto;
      background: #ffffff; padding: 12mm 13mm 11mm;
      box-shadow: 0 8px 28px rgba(30,27,51,0.16);
      display: flex; flex-direction: column; justify-content: space-between;
      page-break-after: always; break-after: page;
    }
    .sheet:last-of-type { page-break-after: auto; break-after: auto; }
    .page-header {
      display: flex; align-items: flex-end; justify-content: space-between;
      border-bottom: 2px solid #9a3412; padding-bottom: 5px; margin-bottom: 9px;
    }
    .ph-eyebrow {
      font-size: 7pt; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.08em; color: #9a3412;
    }
    .ph-title {
      margin: 1px 0 0; font-family: Georgia, 'Cormorant Garamond', serif;
      font-size: 16pt; font-weight: 700; color: #1e1b33; line-height: 1.15;
    }
    .ph-meta {
      text-align: right; font-size: 7.4pt; color: #5d5669;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
    }
    .page-body { flex: 1; }
    .page-footer {
      display: flex; justify-content: space-between;
      border-top: 1px solid #dfd1b8; padding-top: 5px; margin-top: 8px;
      font-size: 7pt; color: #7f778a;
    }
    h3.sec-h {
      font-family: Georgia, serif; font-size: 11.2pt; color: #1e1b33;
      margin: 9px 0 4px; padding-left: 7px; border-left: 3px solid #a16207;
    }
    p.lead { margin: 0 0 7px; color: #3f3a4d; font-size: 8.5pt; }
    .cover-hero {
      border: 1.5px solid #c8b28e; border-top: 4px solid #9a3412;
      background: #faf4e8; border-radius: 8px; padding: 14px 16px; margin-bottom: 10px;
    }
    .cover-name {
      font-family: Georgia, serif; font-size: 24pt; font-weight: 700; color: #1e1b33; margin: 2px 0;
    }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin: 7px 0 10px; }
    .kpi-cell {
      border: 1px solid #dfd1b8; background: #faf4e8; border-radius: 6px; padding: 7px 8px;
    }
    .kpi-label {
      font-size: 6.7pt; text-transform: uppercase; letter-spacing: 0.04em;
      color: #7f778a; font-weight: 700;
    }
    .kpi-val { font-family: Georgia, serif; font-size: 12.5pt; font-weight: 700; color: #1e1b33; }
    .kpi-sub { font-size: 7pt; color: #5d5669; }
    .charts-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 8px; }
    .svg-chart-box {
      border: 1px solid #dfd1b8; border-radius: 7px; padding: 6px; background: #fffdf8; text-align: center;
    }
    .svg-chart-title {
      font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
      color: #9a3412; margin-bottom: 4px;
    }
    table { width: 100%; border-collapse: collapse; margin: 4px 0 8px; font-size: 7.7pt; }
    table.compact { font-size: 7pt; }
    table.compact th, table.compact td { padding: 3px 4px; }
    thead th {
      background: #faf4e8; color: #5d5669; text-transform: uppercase;
      letter-spacing: 0.03em; font-size: 6.6pt; font-weight: 700; text-align: left;
      padding: 4.5px 6px; border-top: 1px solid #c8b28e; border-bottom: 1.5px solid #c8b28e;
    }
    tbody td { padding: 4px 6px; border-bottom: 1px solid #eae0cc; vertical-align: top; }
    tbody tr:nth-child(even) td { background: #fcfaf4; }
    tbody tr.hl-row td { background: #fdf3dc !important; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .small { font-size: 6.9pt; color: #5d5669; }
    .pill {
      display: inline-block; padding: 1px 6px; border-radius: 999px;
      font-size: 6.6pt; font-weight: 700; white-space: nowrap;
    }
    .pill-good { background: #e2f5e9; color: #166534; border: 1px solid #b8e1c8; }
    .pill-mid  { background: #fbf0d3; color: #a16207; border: 1px solid #ebd599; }
    .pill-bad  { background: #fce8e6; color: #991b1b; border: 1px solid #f0b8b3; }
    .box {
      border: 1px solid #dfd1b8; background: #faf4e8; border-radius: 6px;
      padding: 8px 10px; margin: 6px 0;
    }
    .box-good { border-left: 4px solid #166534; background: #f3faf5; }
    .box-mid  { border-left: 4px solid #a16207; background: #fdf9ec; }
    .box-bad  { border-left: 4px solid #991b1b; background: #fdf3f2; }
    .box-title { font-size: 8.6pt; font-weight: 700; margin-bottom: 2px; color: #1e1b33; }
    ul.clean-list { margin: 3px 0 0; padding-left: 15px; font-size: 7.9pt; }
    ul.clean-list li { margin-bottom: 2px; }
    .spectrum-wrap {
      position: relative; margin: 10px 0 18px; border: 1px solid #c8b28e;
      border-radius: 7px; overflow: hidden; display: flex; height: 48px;
    }
    .spec-seg {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      color: #fffdf8; font-size: 6.8pt; font-weight: 700;
      border-right: 1px solid rgba(255,255,255,0.65); overflow: hidden; text-align: center;
      padding: 0 2px;
    }
    .spec-seg:last-child { border-right: none; }
    .spec-marker {
      position: absolute; top: 0; bottom: 0; width: 2px; background: #1e1b33;
      box-shadow: 0 0 0 1px #fffdf8;
    }
    .legend-row { display: flex; flex-wrap: wrap; gap: 10px; font-size: 7.2pt; color: #5d5669; margin-bottom: 8px; }
    .legend-row i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 3px; vertical-align: middle; }
    .hm-peak { background: #166534; color: #fffdf8; font-weight: 700; text-align: center; }
    .hm-supp { background: #e2f5e9; color: #166534; font-weight: 700; text-align: center; }
    .hm-neut { background: #fbf0d3; color: #a16207; font-weight: 700; text-align: center; }
    .hm-caut { background: #fce8e6; color: #991b1b; font-weight: 700; text-align: center; }
    @media print {
      html, body { background: #ffffff; }
      .toolbar { display: none !important; }
      .sheet { width: auto; min-height: 272mm; margin: 0; padding: 0; box-shadow: none; }
    }
  `;
}

function pageWrap(params: {
  eyebrow: string;
  title: string;
  rightMeta: string;
  body: string;
  footerLeft: string;
  pageNum: number;
  totalPages: number;
}): string {
  return `
    <section class="sheet">
      <div>
        <header class="page-header">
          <div>
            <div class="ph-eyebrow">${esc(params.eyebrow)}</div>
            <h2 class="ph-title">${esc(params.title)}</h2>
          </div>
          <div class="ph-meta">${esc(params.rightMeta)}</div>
        </header>
        <div class="page-body">${params.body}</div>
      </div>
      <footer class="page-footer">
        <span>${esc(params.footerLeft)}</span>
        <span class="mono">Page ${params.pageNum} of ${params.totalPages}</span>
      </footer>
    </section>
  `;
}

function localTodayStr(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

/**
 * Builds the complete, print-ready 11-page A4 Kundali Report covering:
 * - Page 1: Cover & Birth Input Details
 * - Page 2: D1/D9 Charts & 9-Graha Table
 * - Page 3: 120-Year Colored Phase Spectrum & Mahadasha Table (Start/End Dates)
 * - Page 4: Current Mahadasha Detail & Separate Antardasha Table
 * - Page 5: Natal Dosha Analysis & Remedies
 * - Page 6: Time Analysis (12-Month Heat Map Matrix & 6-Domain Year Report)
 * - Page 7: Janma Nakshatra × Planet Compatibility + 9-Tara Navatara Table
 * - Page 8: Next 1-Year Remedies — Table A: Tithi-Specific (Date, Tithi, Muhurta)
 * - Page 9: Next 1-Year Remedies — Table B: Day-Specific (Weekday)
 * - Page 10: Next 1-Year Remedies — Table C: Nakshatra & Planet-Specific
 * - Page 11: Method, Confidence Audit & Disclaimer
 */
export function buildKundaliA4PdfHtml(params: {
  chart: KundaliChart;
  lang: DisplayLang;
  todayRefStr?: string;
}): string {
  const { chart, lang } = params;
  const p = (id: string) => formatPlanetName(id, lang);
  const s = (v: number | string) => formatSignName(v, lang);
  const personName = formatProfileName(chart.input.name) || 'Janma Kundali';
  const todayStr = params.todayRefStr ?? localTodayStr();
  const todayYear = Number(todayStr.slice(0, 4));
  const asOfDate = new Date(`${todayStr}T12:00:00Z`);

  const navamsa = computeNavamsaChart(chart);
  const dasha = computeVimshottariDasha(chart, { asOfDate });
  const natalDoshas = analyzeNatalDoshas(chart, { navamsa, dasha });
  const backtest = runBacktest(chart.input, []);
  const yearReport = computeYearAnalysis(chart, todayYear, dasha);
  const todayTiming = computeDailyTiming(chart, todayStr, dasha);
  const natalMoon = chart.planets.find((x) => x.id === 'Moon')!;
  const natalSun = chart.planets.find((x) => x.id === 'Sun')!;
  const compatRows = computeNakshatraPlanetCompatibility(chart, todayTiming, dasha);
  const personalNavatara = buildPersonalNavatara(natalMoon.nakshatraIndex);

  // Build rolling next 365-day daily reports (from today -> +364 days) for accurate upcoming 1-year remedy tables
  const next365Days: DailyTimingReport[] = [];
  for (let i = 0; i < 365; i++) {
    const dStr = addDaysToDateStr(todayStr, i);
    // Reuse yearReport days when in same year for speed
    const cached = dStr.startsWith(`${todayYear}-`)
      ? yearReport.days.find((d) => d.dateStr === dStr)
      : undefined;
    next365Days.push(cached ?? computeDailyTiming(chart, dStr, dasha, { includeHourly: false }));
  }
  const fullYearSchedule = buildRemedySchedule(chart, next365Days, natalDoshas.all);

  // Separate Remedy Table A: Tithi-Specific (Amavasya, Purnima, Ekadashi, Pradosh & tithi-based dosha items)
  const tithiRemedyRows = fullYearSchedule.flatMap((day) =>
    day.items
      .filter((it) => {
        if (it.source === 'tithi' && it.triggerLabel !== 'Janma Nakshatra') return true;
        if (it.source === 'dosha' && ['Amavasya', 'Purnima'].some((k) => it.triggerLabel.includes(k))) return true;
        return false;
      })
      .map((it) => ({ day, it }))
  );

  // Separate Remedy Table B: Day-Specific (Weekday recurring dosha practices + next upcoming occurrences)
  const weekdayRulesMap = new Map<string, { weekday: string; doshaName: string; title: string; action: string; mantra?: string; count: number; nextDates: { dateStr: string; tithi: string; abhijit: string; rahu: string }[] }>();
  for (const day of fullYearSchedule) {
    for (const it of day.items) {
      if (it.source !== 'dosha') continue;
      if (['Amavasya', 'Purnima', 'Janma Nakshatra'].some((k) => it.triggerLabel.includes(k))) continue;
      const key = `${it.doshaId ?? it.doshaName}|${it.title}|${day.weekdayName}`;
      const existing = weekdayRulesMap.get(key);
      const sampleEntry = {
        dateStr: day.dateStr,
        tithi: `${day.paksha.slice(0, 2)} ${day.tithiName}`,
        abhijit: day.abhijitWindow,
        rahu: day.rahuKaalWindow,
      };
      if (existing) {
        existing.count += 1;
        if (existing.nextDates.length < 3) existing.nextDates.push(sampleEntry);
      } else {
        weekdayRulesMap.set(key, {
          weekday: day.weekdayName,
          doshaName: it.doshaName,
          title: it.title,
          action: it.action,
          mantra: it.mantra,
          count: 1,
          nextDates: [sampleEntry],
        });
      }
    }
  }
  const weekdayRemedyRows = Array.from(weekdayRulesMap.values());

  // Separate Remedy Table C: Nakshatra-Specific (all monthly Janma Star Return dates in next 1 year)
  const nakshatraRemedyRows = fullYearSchedule.flatMap((day) =>
    day.items
      .filter((it) => it.triggerLabel === 'Janma Nakshatra')
      .map((it) => ({ day, it }))
  );

  // Planet-Specific Remedies (active MD/AD/PD + planets tied to active/partial natal doshas)
  const planetSet = new Set<GrahaId>();
  if (dasha.currentMahadasha?.lord) planetSet.add(dasha.currentMahadasha.lord);
  if (dasha.currentAntardasha?.lord) planetSet.add(dasha.currentAntardasha.lord);
  if (dasha.currentPratyantardasha?.lord) planetSet.add(dasha.currentPratyantardasha.lord);
  for (const d of natalDoshas.all) {
    if (d.present && (d.effectiveState === 'active' || d.effectiveState === 'partial')) {
      for (const pl of d.involvedPlanets ?? d.knowledge.primaryPlanets) planetSet.add(pl);
    }
  }
  if (planetSet.size === 0) planetSet.add(natalMoon.nakshatraLord);

  const totalPages = 11;
  const endRangeStr = addDaysToDateStr(todayStr, 364);
  const footerLeft = `VedicAstro Complete Kundali Report · ${personName} · Generated ${todayStr}`;
  const rightMeta = `${chart.ayanamshaLabel}\n${chart.input.nodeType === 'true' ? 'True' : 'Mean'} Nodes`;

  // 120-Year Spectrum calculation
  const spectrumStartMs = backtest.mahadashaSpectrum[0]?.startDate.getTime() ?? asOfDate.getTime();
  const spectrumEndMs =
    backtest.mahadashaSpectrum[backtest.mahadashaSpectrum.length - 1]?.endDate.getTime() ??
    spectrumStartMs + 120 * 365.2425 * 86400000;
  const totalSpanMs = Math.max(1, spectrumEndMs - spectrumStartMs);
  const nowPct = Math.max(0, Math.min(100, ((asOfDate.getTime() - spectrumStartMs) / totalSpanMs) * 100));

  const currentMdSpec =
    backtest.mahadashaSpectrum.find((m) => m.horizon === 'current') ??
    backtest.mahadashaSpectrum[0];

  const pages: string[] = [];

  // PAGE 1: Cover & Birth Input Details
  pages.push(
    pageWrap({
      eyebrow: 'VedicAstro · Complete Printable Kundali Report (A4)',
      title: 'Cover & Birth Details',
      rightMeta,
      footerLeft,
      pageNum: 1,
      totalPages,
      body: `
        <div class="cover-hero">
          <div class="ph-eyebrow">Janma Kundali · Time Analysis · Remedies · 120-Year Dasha Spectrum</div>
          <div class="cover-name">${esc(personName)}</div>
          <p class="lead" style="margin-bottom:0;">
            ${esc(chart.input.date)} at ${esc(chart.input.time)} · ${esc(chart.input.placeLabel)} (${esc(chart.utcOffsetLabel)})
          </p>
        </div>

        <div class="kpi-grid">
          <div class="kpi-cell">
            <div class="kpi-label">Lagna (D1 / D9)</div>
            <div class="kpi-val">${esc(s(chart.lagna.signIndex))} / ${esc(s(navamsa.chart.lagna.signIndex))}</div>
            <div class="kpi-sub mono">${esc(chart.lagna.dmsInSign.short)}</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Moon Sign (Rashi)</div>
            <div class="kpi-val">${esc(s(natalMoon.signIndex))}</div>
            <div class="kpi-sub mono">${esc(natalMoon.dmsInSign.short)} · Lord ${esc(p(natalMoon.signLord))}</div>
          </div>
          <div class="kpi-cell">
            <div className="kpi-label">Janma Nakshatra</div>
            <div class="kpi-val">${esc(natalMoon.nakshatraName)} P${natalMoon.pada}</div>
            <div class="kpi-sub">Lord: ${esc(p(natalMoon.nakshatraLord))}</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Running Dasha</div>
            <div class="kpi-val">${esc(dasha.currentMahadasha ? p(dasha.currentMahadasha.lord) : '—')}–${esc(dasha.currentAntardasha ? p(dasha.currentAntardasha.lord) : '—')}</div>
            <div class="kpi-sub">PD: ${esc(dasha.currentPratyantardasha ? p(dasha.currentPratyantardasha.lord) : '—')}</div>
          </div>
        </div>

        <h3 class="sec-h">Birth &amp; Astronomical Input Details</h3>
        <table>
          <thead><tr><th style="width:32%">Parameter</th><th>Value</th></tr></thead>
          <tbody>
            <tr><td><strong>Name</strong></td><td>${esc(personName)}</td></tr>
            <tr><td><strong>Birth Date / Local Time</strong></td><td class="mono">${esc(chart.input.date)} · ${esc(chart.input.time)}</td></tr>
            <tr><td><strong>Place of Birth</strong></td><td>${esc(chart.input.placeLabel)}</td></tr>
            <tr><td><strong>Coordinates</strong></td><td class="mono">${esc(fmtCoords(chart.input.latitude, chart.input.longitude))}</td></tr>
            <tr><td><strong>Timezone / UTC Offset</strong></td><td class="mono">${esc(chart.input.timezone)} (${esc(chart.utcOffsetLabel)})</td></tr>
            <tr><td><strong>UTC Instant / Julian Day</strong></td><td class="mono">${esc(chart.utcDate.toISOString().replace('T', ' ').slice(0, 19))} UTC · JD ${chart.julianDayUT.toFixed(4)}</td></tr>
            <tr><td><strong>Ayanamsha / Nodes / House</strong></td><td>${esc(chart.ayanamshaLabel)} (${esc(chart.ayanamshaDms.short)}) · ${chart.input.nodeType === 'true' ? 'True' : 'Mean'} Nodes · Whole-Sign</td></tr>
            <tr><td><strong>Sun Sign</strong></td><td>${esc(s(natalSun.signIndex))} (H${natalSun.house}, ${esc(natalSun.dmsInSign.short)})</td></tr>
          </tbody>
        </table>

        <h3 class="sec-h">Report Contents (11 Sequential A4 Pages)</h3>
        <table class="compact">
          <thead><tr><th>Page</th><th>Section</th><th>Page</th><th>Section</th></tr></thead>
          <tbody>
            <tr><td class="mono"><strong>P1</strong></td><td>Cover &amp; Birth Details</td><td class="mono"><strong>P7</strong></td><td>Janma Nakshatra × Planet (${esc(natalMoon.nakshatraName)})</td></tr>
            <tr><td class="mono"><strong>P2</strong></td><td>D1 / D9 Charts &amp; 9 Grahas</td><td class="mono"><strong>P8</strong></td><td>1-Yr Remedies A: Tithi-Specific</td></tr>
            <tr><td class="mono"><strong>P3</strong></td><td>120-Yr Phase Spectrum &amp; Mahadasha</td><td class="mono"><strong>P9</strong></td><td>1-Yr Remedies B: Day-Specific (Weekday)</td></tr>
            <tr><td class="mono"><strong>P4</strong></td><td>Current Mahadasha &amp; Antardasha Table</td><td class="mono"><strong>P10</strong></td><td>1-Yr Remedies C: Nakshatra &amp; Planet</td></tr>
            <tr><td class="mono"><strong>P5</strong></td><td>Natal Dosha Analysis &amp; Cancellations</td><td class="mono"><strong>P11</strong></td><td>Method, Confidence Audit &amp; Disclaimer</td></tr>
            <tr><td class="mono"><strong>P6</strong></td><td>Time Analysis (${todayYear} Year Report)</td><td></td><td></td></tr>
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 2: D1 & D9 Charts + Planetary Table
  pages.push(
    pageWrap({
      eyebrow: 'Page 2 · Charts & Graha Positions',
      title: 'D1 Rashi & D9 Navamsa Charts',
      rightMeta,
      footerLeft,
      pageNum: 2,
      totalPages,
      body: `
        <div class="charts-row">
          ${renderNorthIndianSvg(chart, `D1 Rashi Chart (${s(chart.lagna.signIndex)} Lagna)`, lang)}
          ${renderNorthIndianSvg(navamsa.chart, `D9 Navamsa Chart (${s(navamsa.chart.lagna.signIndex)} Lagna)`, lang)}
        </div>

        <h3 class="sec-h">Planetary Positions (9 Grahas — Sidereal Whole-Sign)</h3>
        <table>
          <thead>
            <tr>
              <th>Graha</th>
              <th>Rashi (Sign)</th>
              <th>Degree</th>
              <th>House</th>
              <th>Nakshatra (Pada)</th>
              <th>Lord</th>
              <th>D9 Sign</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${chart.planets
              .map((pl) => {
                const d9Pl = navamsa.chart.planets.find((x) => x.id === pl.id);
                const flags = [
                  pl.dignity !== 'Neutral' ? pl.dignity : '',
                  pl.isRetrograde && pl.id !== 'Rahu' && pl.id !== 'Ketu' ? 'Retro' : '',
                  pl.isCombust ? 'Combust' : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Normal';
                const tone =
                  pl.dignity === 'Exalted' || pl.dignity === 'Own Sign' || pl.dignity === 'Moolatrikona'
                    ? 'good'
                    : pl.dignity === 'Debilitated' || pl.isCombust
                    ? 'bad'
                    : 'mid';
                return `<tr>
                  <td><strong>${esc(p(pl.id))}</strong></td>
                  <td>${esc(s(pl.signIndex))}</td>
                  <td class="mono">${esc(pl.dmsInSign.short)}</td>
                  <td class="mono">H${pl.house}</td>
                  <td>${esc(pl.nakshatraName)} P${pl.pada}</td>
                  <td>${esc(p(pl.nakshatraLord))}</td>
                  <td>${esc(d9Pl ? s(d9Pl.signIndex) : '—')}</td>
                  <td>${pillHtml(flags, tone)}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 3: 120-Year Colored Phase Spectrum + Complete Mahadasha Table (with Start & End Dates)
  pages.push(
    pageWrap({
      eyebrow: 'Page 3 · Backtest Phase Spectrum (120 Years)',
      title: '120-Year Colored Phase Spectrum & Mahadasha Table',
      rightMeta,
      footerLeft,
      pageNum: 3,
      totalPages,
      body: `
        <p class="lead">Color-coded lifetime Vimshottari Mahadasha quality spectrum scored using classical lordship, Yogakaraka status, D1/D9 dignity, Raj Yoga &amp; planetary strength.</p>
        <div class="legend-row">
          <span><i style="background:#166534;"></i>Great</span>
          <span><i style="background:#4d7c4f;"></i>Good</span>
          <span><i style="background:#ca9a2e;"></i>Mixed</span>
          <span><i style="background:#c2590a;"></i>Challenging</span>
          <span><i style="background:#991b1b;"></i>Difficult</span>
          <span><i style="background:#1e1b33;width:3px;"></i>Today (${todayStr})</span>
        </div>
        <div class="spectrum-wrap">
          ${backtest.mahadashaSpectrum
            .map((md) => {
              const widthPct = ((md.endDate.getTime() - md.startDate.getTime()) / totalSpanMs) * 100;
              return `<div class="spec-seg" style="width:${widthPct.toFixed(2)}%;background:${ratingColor(md.rating)};">
                <span>${esc(formatPlanetAbbr(md.mdLord, lang))}</span>
                <span style="font-size:6pt;opacity:0.9;">${md.avgScore}</span>
              </div>`;
            })
            .join('')}
          <div class="spec-marker" style="left:${nowPct.toFixed(2)}%;" title="Today"></div>
        </div>

        <h3 class="sec-h">Vimshottari Mahadasha Table (Start Date &amp; End Date)</h3>
        <table>
          <thead>
            <tr>
              <th>Mahadasha</th>
              <th>Start Date</th>
              <th>End Date</th>
              <th>Duration</th>
              <th>Avg Score</th>
              <th>Rating</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${backtest.mahadashaSpectrum
              .map((md) => {
                const durY = ((md.endDate.getTime() - md.startDate.getTime()) / (365.2425 * 86400000)).toFixed(2);
                return `<tr class="${md.horizon === 'current' ? 'hl-row' : ''}">
                  <td><strong>${esc(p(md.mdLord))} Mahadasha</strong></td>
                  <td class="mono">${fmtDate(md.startDate)}</td>
                  <td class="mono">${fmtDate(md.endDate)}</td>
                  <td class="mono">${durY} yrs</td>
                  <td class="mono"><strong>${md.avgScore}/100</strong></td>
                  <td>${pillHtml(md.ratingLabel, ratingPillTone(md.rating))}</td>
                  <td>${esc(md.horizon.toUpperCase())}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 4: Current Mahadasha Detail & Separate Antardasha Table
  pages.push(
    pageWrap({
      eyebrow: 'Page 4 · Active Dasha Breakdown',
      title: `Current Mahadasha (${currentMdSpec ? p(currentMdSpec.mdLord) : '—'}) & Antardasha Table`,
      rightMeta,
      footerLeft,
      pageNum: 4,
      totalPages,
      body: currentMdSpec
        ? `
          <div class="box box-${ratingPillTone(currentMdSpec.rating)}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div class="box-title" style="font-size:11pt;">Current Mahadasha: ${esc(p(currentMdSpec.mdLord))} Mahadasha</div>
              <div>${pillHtml(`${currentMdSpec.avgScore}/100 · ${currentMdSpec.ratingLabel}`, ratingPillTone(currentMdSpec.rating))}</div>
            </div>
            <table>
              <thead><tr><th>Start Date</th><th>End Date</th><th>Active Antardasha</th><th>Active Pratyantardasha</th></tr></thead>
              <tbody>
                <tr>
                  <td class="mono"><strong>${fmtDate(currentMdSpec.startDate)}</strong></td>
                  <td class="mono"><strong>${fmtDate(currentMdSpec.endDate)}</strong></td>
                  <td>${esc(dasha.currentAntardasha ? `${p(dasha.currentAntardasha.lord)} (${fmtDate(dasha.currentAntardasha.startDate)} → ${fmtDate(dasha.currentAntardasha.endDate)})` : '—')}</td>
                  <td>${esc(dasha.currentPratyantardasha ? `${p(dasha.currentPratyantardasha.lord)} (${fmtDate(dasha.currentPratyantardasha.startDate)} → ${fmtDate(dasha.currentPratyantardasha.endDate)})` : '—')}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3 class="sec-h">Antardasha Table inside ${esc(p(currentMdSpec.mdLord))} Mahadasha</h3>
          <table>
            <thead>
              <tr>
                <th>Antardasha</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Duration</th>
                <th>Score</th>
                <th>Rating</th>
                <th>Status</th>
                <th>Classical Basis</th>
              </tr>
            </thead>
            <tbody>
              ${currentMdSpec.subPhases
                .map((ad) => `<tr class="${ad.horizon === 'current' ? 'hl-row' : ''}">
                  <td><strong>${esc(p(ad.mdLord))}–${esc(p(ad.adLord))}</strong>${ad.isRajYog ? ' <span class="pill pill-good">Raj Yog</span>' : ''}</td>
                  <td class="mono">${fmtDate(ad.startDate)}</td>
                  <td class="mono">${fmtDate(ad.endDate)}</td>
                  <td class="mono">${ad.durationYears.toFixed(2)}y</td>
                  <td class="mono"><strong>${ad.score}/100</strong></td>
                  <td>${pillHtml(ad.ratingLabel, ratingPillTone(ad.rating))}</td>
                  <td>${esc(ad.horizon.toUpperCase())}</td>
                  <td style="font-size:7pt;">${esc(ad.reasons.slice(0, 2).join(' · '))}</td>
                </tr>`)
                .join('')}
            </tbody>
          </table>

          ${
            dasha.currentPratyantardashas.length > 0
              ? `<h3 class="sec-h">Pratyantardashas in Active ${esc(p(currentMdSpec.mdLord))}–${esc(dasha.currentAntardasha ? p(dasha.currentAntardasha.lord) : '—')} Antardasha</h3>
                 <table class="compact">
                   <thead><tr><th>PD Lord</th><th>Start Date</th><th>End Date</th><th>Status</th></tr></thead>
                   <tbody>
                     ${dasha.currentPratyantardashas
                       .map((pd) => `<tr class="${pd.isCurrent ? 'hl-row' : ''}">
                         <td><strong>${esc(p(pd.lord))} PD</strong></td>
                         <td class="mono">${fmtDate(pd.startDate)}</td>
                         <td class="mono">${fmtDate(pd.endDate)}</td>
                         <td>${esc(pd.status.toUpperCase())}</td>
                       </tr>`)
                       .join('')}
                   </tbody>
                 </table>`
              : ''
          }
        `
        : '<p class="lead">Unable to determine current Mahadasha.</p>',
    })
  );

  // PAGE 5: Natal Dosha Analysis
  const activeDoshas = natalDoshas.all.filter((d) => d.present && (d.effectiveState === 'active' || d.effectiveState === 'partial'));
  const cancelledDoshas = natalDoshas.all.filter((d) => d.present && d.effectiveState === 'cancelled');
  const clearDoshas = natalDoshas.all.filter((d) => !d.present);

  pages.push(
    pageWrap({
      eyebrow: 'Page 5 · Classical Natal Dosha Review',
      title: 'Dosha Analysis, Bhanga Cancellations & D9 Protection',
      rightMeta,
      footerLeft,
      pageNum: 5,
      totalPages,
      body: `
        <div class="kpi-grid" style="grid-template-columns:repeat(3,1fr);">
          <div class="kpi-cell"><div class="kpi-label">Active / Partial</div><div class="kpi-val mono">${activeDoshas.length}</div></div>
          <div class="kpi-cell"><div class="kpi-label">Cancelled / D9 Protected</div><div class="kpi-val mono">${cancelledDoshas.length}</div></div>
          <div class="kpi-cell"><div class="kpi-label">Clear (Not Present)</div><div class="kpi-val mono">${clearDoshas.length}</div></div>
        </div>

        <h3 class="sec-h">Present Doshas (Active, Partial &amp; Cancelled)</h3>
        ${
          activeDoshas.length + cancelledDoshas.length === 0
            ? '<div class="box box-good"><div class="box-title">No major natal doshas active or present.</div></div>'
            : `<table>
                <thead><tr><th>Dosha</th><th>Effective State</th><th>Summary / D9 / Timing</th></tr></thead>
                <tbody>
                  ${[...activeDoshas, ...cancelledDoshas]
                    .map((d) => {
                      const t = d.effectiveState === 'cancelled' ? 'good' : d.effectiveState === 'partial' ? 'mid' : 'bad';
                      return `<tr>
                        <td><strong>${esc(d.knowledge.name)}</strong></td>
                        <td>${pillHtml(d.effectiveState.toUpperCase(), t)}</td>
                        <td><strong>${esc(d.conclusionHeadline)}</strong><div class="small">${esc(d.conclusionBody)}</div></td>
                      </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>`
        }

        <h3 class="sec-h">Clear Doshas (Not Present in Birth Chart)</h3>
        <p class="lead">${esc(clearDoshas.map((d) => d.knowledge.name).join(' · ') || '—')}</p>
      `,
    })
  );

  // PAGE 6: Time Analysis — 12-Month Overview & 6-Domain Year Report
  pages.push(
    pageWrap({
      eyebrow: `Page 6 · Time Analysis (${todayYear} Overview)`,
      title: 'Annual Domain Matrix, Gochar & Confidence Audit',
      rightMeta,
      footerLeft,
      pageNum: 6,
      totalPages,
      body: `
        <h3 class="sec-h">${todayYear} Monthly Domain Heat-Map Matrix (All 6 Parameters)</h3>
        <table class="compact">
          <thead>
            <tr>
              <th>Month</th><th>Dasha</th>
              ${FOCUS_DOMAIN_ORDER.map((d) => `<th style="text-align:center;">${esc(DOMAIN_META[d].shortLabel)}</th>`).join('')}
              <th>Peak / Caut.</th>
            </tr>
          </thead>
          <tbody>
            ${yearReport.months
              .map((m) => `<tr>
                <td><strong>${esc(m.shortName)}</strong></td>
                <td class="mono">${esc(m.dominantDasha)}</td>
                ${FOCUS_DOMAIN_ORDER.map((d) => `<td class="${zoneCellClass(m.avgScores[d])} mono">${m.avgScores[d]}</td>`).join('')}
                <td class="mono">${m.peakDays} / ${m.cautionDays}</td>
              </tr>`)
              .join('')}
          </tbody>
        </table>

        <h3 class="sec-h">6-Domain Annual Summary with Confidence Scoring</h3>
        <table>
          <thead><tr><th>Domain</th><th>Avg</th><th>Best Month</th><th>Quietest</th><th>Confidence</th><th>Basis / Summary</th></tr></thead>
          <tbody>
            ${yearReport.domains
              .map((dom) => `<tr>
                <td><strong>${esc(dom.label)}</strong><div class="small">${esc(dom.sanskritTerm)}</div></td>
                <td class="mono"><strong>${dom.avgScore}</strong></td>
                <td>${esc(dom.bestMonth.name.slice(0, 3))} (${dom.bestMonth.score})</td>
                <td>${esc(dom.quietestMonth.name.slice(0, 3))} (${dom.quietestMonth.score})</td>
                <td>${pillHtml(`${dom.confidence.score}%`, dom.confidence.level === 'high' ? 'good' : dom.confidence.level === 'moderate' ? 'mid' : 'bad')}</td>
                <td style="font-size:7pt;">${esc(dom.summary)}</td>
              </tr>`)
              .join('')}
          </tbody>
        </table>

        <h3 class="sec-h">Slow-Planet Gochar (${todayYear})</h3>
        <table class="compact">
          <thead><tr><th>Planet</th><th>Sign Span</th><th>From Moon / Lagna</th><th>Phase</th><th>Confidence</th></tr></thead>
          <tbody>
            ${yearReport.gocharReports
              .flatMap((rep) =>
                rep.spans.map(
                  (sp) => `<tr>
                    <td><strong>${esc(p(rep.planet))}</strong></td>
                    <td class="mono">${esc(s(sp.signIndex))} (${sp.startDateStr.slice(5)} → ${sp.endDateStr.slice(5)})</td>
                    <td class="mono">H${sp.houseFromMoon} / H${sp.houseFromLagna}</td>
                    <td>${pillHtml(sp.specialPhase ?? sp.polarity.toUpperCase(), sp.polarity === 'benefic' ? 'good' : sp.polarity === 'challenging' ? 'bad' : 'mid')}</td>
                    <td class="mono">${rep.confidence.score}%</td>
                  </tr>`
                )
              )
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 7: Janma Nakshatra × Planet Compatibility + 9-Tara Navatara Table
  pages.push(
    pageWrap({
      eyebrow: 'Page 7 · Personal Nakshatra Matrix',
      title: `Janma Nakshatra × Planet Compatibility (${natalMoon.nakshatraName})`,
      rightMeta,
      footerLeft,
      pageNum: 7,
      totalPages,
      body: `
        <p class="lead">Shows how each of the 9 Grahas relates to ${esc(personName)}’s birth Nakshatra lord (<strong>${esc(p(natalMoon.nakshatraLord))}</strong>), active Dasha roles, and practical financial/health guidance.</p>
        <table>
          <thead>
            <tr>
              <th>Planet</th>
              <th>Relation to ${esc(p(natalMoon.nakshatraLord))}</th>
              <th>Active Role / Dasha</th>
              <th>Financial Guidance</th>
              <th>Health Guidance</th>
            </tr>
          </thead>
          <tbody>
            ${compatRows
              .map((r) => {
                const t = r.relationToJanmaLord === 'friend' || r.relationLabel.includes('Self') ? 'good' : r.relationToJanmaLord === 'enemy' ? 'bad' : 'mid';
                return `<tr>
                  <td><strong>${esc(p(r.planet))}</strong></td>
                  <td>${pillHtml(r.relationLabel, t)}</td>
                  <td>${esc(r.todayRole ?? '—')}</td>
                  <td style="font-size:7.3pt;">${esc(r.financialHint)}</td>
                  <td style="font-size:7.3pt;">${esc(r.healthHint)}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>

        <h3 class="sec-h">Personal 9-Tara Navatara Chakra (from ${esc(natalMoon.nakshatraName)})</h3>
        <table class="compact">
          <thead><tr><th>Tara</th><th>Quality</th><th>Score</th><th>Your 3 Stars</th><th>Meaning</th></tr></thead>
          <tbody>
            ${personalNavatara
              .map((row) => `<tr>
                <td><strong>${row.tara.index + 1}. ${esc(row.tara.name)}</strong></td>
                <td>${pillHtml(row.tara.quality.toUpperCase(), row.tara.quality === 'auspicious' ? 'good' : row.tara.quality === 'caution' ? 'bad' : 'mid')}</td>
                <td class="mono">${row.tara.baseScore}</td>
                <td>${esc(row.nakshatras.join(', '))}</td>
                <td>${esc(row.tara.meaning)}</td>
              </tr>`)
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 8: Next 1-Year Remedy Schedule — Table A: Tithi-Specific
  pages.push(
    pageWrap({
      eyebrow: `Page 8 · Next 1-Year Remedies (${todayStr} → ${endRangeStr})`,
      title: 'Table A: Tithi-Specific Remedies & Sacred Tithis',
      rightMeta,
      footerLeft,
      pageNum: 8,
      totalPages,
      body: `
        <p class="lead">Upcoming Amavasya, Purnima, Ekadashi, Pradosh &amp; tithi-triggered dosha practices for the next 365 days (day-specific, Nakshatra &amp; planet remedies are separated on Pages 9–10).</p>
        <table class="compact">
          <thead>
            <tr>
              <th>Date / Day</th>
              <th>Tithi</th>
              <th>Abhijit Muhurta</th>
              <th>Rahu Kaal</th>
              <th>Suggested Tithi Remedy / Practice</th>
            </tr>
          </thead>
          <tbody>
            ${tithiRemedyRows
              .slice(0, 32)
              .map(({ day, it }) => `<tr>
                <td class="mono"><strong>${day.dateStr}</strong><div class="small">${esc(day.weekdayName.slice(0, 3))}</div></td>
                <td>${esc(day.paksha)} ${esc(day.tithiName)}<div class="small">${esc(it.triggerLabel)}</div></td>
                <td class="mono" style="color:#166534;">${esc(day.abhijitWindow)}</td>
                <td class="mono" style="color:#991b1b;">${esc(day.rahuKaalWindow)}</td>
                <td><strong>${esc(it.title)}:</strong> ${esc(it.action)}${it.mantra ? ` <span class="mono small">(${esc(it.mantra)})</span>` : ''}</td>
              </tr>`)
              .join('')}
          </tbody>
        </table>
        ${tithiRemedyRows.length > 32 ? `<p class="small">Showing first 32 of ${tithiRemedyRows.length} upcoming tithi entries over the next 365 days.</p>` : ''}
      `,
    })
  );

  // PAGE 9: Next 1-Year Remedy Schedule — Table B: Day-Specific (Weekday)
  pages.push(
    pageWrap({
      eyebrow: `Page 9 · Next 1-Year Remedies (${todayStr} → ${endRangeStr})`,
      title: 'Table B: Day-Specific (Weekday) Remedies',
      rightMeta,
      footerLeft,
      pageNum: 9,
      totalPages,
      body: `
        <p class="lead">Recurring weekday practices linked to ${esc(personName)}’s active/partial natal doshas — separated cleanly from Tithi, Nakshatra, and Planet tables.</p>
        ${
          weekdayRemedyRows.length === 0
            ? '<div class="box box-good"><div class="box-title">No recurring weekday dosha remedies required.</div><p class="lead" style="margin:0;">Optional general weekday observance may follow the active planet table on Page 10.</p></div>'
            : `<table>
                <thead>
                  <tr>
                    <th>Weekday</th>
                    <th>Dosha &amp; Practice</th>
                    <th>Days / Yr</th>
                    <th>Next 3 Upcoming Dates (Tithi · Abhijit · Rahu Kaal)</th>
                  </tr>
                </thead>
                <tbody>
                  ${weekdayRemedyRows
                    .map((row) => `<tr>
                      <td><strong>Every ${esc(row.weekday)}</strong></td>
                      <td>
                        <strong>[${esc(row.doshaName)}] ${esc(row.title)}</strong>
                        <div class="small">${esc(row.action)}${row.mantra ? ` · Mantra: <span class="mono">${esc(row.mantra)}</span>` : ''}</div>
                      </td>
                      <td class="mono">${row.count}</td>
                      <td class="mono" style="font-size:6.8pt;">
                        ${row.nextDates.map((d) => `<div><strong>${d.dateStr}</strong> (${esc(d.tithi)}) · ${esc(d.abhijit)} / <span style="color:#991b1b;">${esc(d.rahu)}</span></div>`).join('')}
                      </td>
                    </tr>`)
                    .join('')}
                </tbody>
              </table>`
        }
      `,
    })
  );

  // PAGE 10: Next 1-Year Remedy Schedule — Table C: Nakshatra & Planet-Specific
  pages.push(
    pageWrap({
      eyebrow: `Page 10 · Next 1-Year Remedies (${todayStr} → ${endRangeStr})`,
      title: 'Table C: Nakshatra & Planet-Specific Remedies',
      rightMeta,
      footerLeft,
      pageNum: 10,
      totalPages,
      body: `
        <h3 class="sec-h">Nakshatra-Specific: Monthly ${esc(natalMoon.nakshatraName)} (Janma Star) Returns</h3>
        <table class="compact">
          <thead><tr><th>Date / Day</th><th>Tithi</th><th>Abhijit Muhurta</th><th>Rahu Kaal</th><th>Suggested Star Practice</th></tr></thead>
          <tbody>
            ${nakshatraRemedyRows
              .map(({ day, it }) => `<tr>
                <td class="mono"><strong>${day.dateStr}</strong> (${esc(day.weekdayName.slice(0, 3))})</td>
                <td>${esc(day.paksha)} ${esc(day.tithiName)}</td>
                <td class="mono" style="color:#166534;">${esc(day.abhijitWindow)}</td>
                <td class="mono" style="color:#991b1b;">${esc(day.rahuKaalWindow)}</td>
                <td>${esc(it.action)}</td>
              </tr>`)
              .join('')}
          </tbody>
        </table>

        <h3 class="sec-h">Planet-Specific Remedies (Active Dasha &amp; Dosha Planets)</h3>
        <table>
          <thead><tr><th>Planet</th><th>Best Day</th><th>Mantra</th><th>Traditional Daan</th><th>Recommended Focus</th></tr></thead>
          <tbody>
            ${Array.from(planetSet)
              .map((pl) => {
                const pr = PLANET_PRACTICES[pl];
                return `<tr>
                  <td><strong>${esc(p(pl))}</strong></td>
                  <td>${esc(pr.weekday)}</td>
                  <td class="mono" style="font-size:7pt;">${esc(pr.mantra)}</td>
                  <td style="font-size:7.3pt;">${esc(pr.daan)}</td>
                  <td style="font-size:7.3pt;">${esc(pr.cautionPractice)}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 11: Method, Confidence Audit & Disclaimer
  pages.push(
    pageWrap({
      eyebrow: 'Page 11 · Audit & Reference',
      title: 'Methodology, Confidence Audit & Disclaimer',
      rightMeta,
      footerLeft,
      pageNum: 11,
      totalPages,
      body: `
        <h3 class="sec-h">Astronomical &amp; Classical Basis</h3>
        <ul class="clean-list">
          <li><strong>Ephemeris:</strong> VSOP87/ELP2000 planetary longitudes, IAU precession/nutation, true obliquity of date, ${esc(chart.ayanamshaLabel)} ayanamsha, ${chart.input.nodeType === 'true' ? 'True osculating' : 'Mean'} lunar nodes, Whole-Sign houses.</li>
          <li><strong>Dasha &amp; Spectrum:</strong> 120-year Vimshottari Mahadasha, Antardasha &amp; Pratyantardasha (365.2425-day Gregorian year basis).</li>
          <li><strong>Time Analysis &amp; Muhurta:</strong> Navatara Chakra, Chandra Bala (<em>Phaladeepika Ch. 26</em>), Tithi/Paksha (<em>Surya Siddhanta</em>), true local sunrise/sunset Abhijit Muhurta &amp; Rahu Kaal.</li>
        </ul>

        <h3 class="sec-h">Audit &amp; Sensitivity Notes</h3>
        <div class="box box-mid">
          <ul class="clean-list">${yearReport.auditNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
        </div>

        <h3 class="sec-h">Disclaimer</h3>
        <p class="lead">This printable VedicAstro A4 report is produced locally for research, personal reflection, and traditional study. Numerical scores and confidence percentages are transparent analytical aids over qualitative classical rules — not licensed financial, legal, medical, or investment advice.</p>
      `,
    })
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Kundali A4 Report — ${esc(personName)}</title>
  <style>${pdfStyles()}</style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-title">Kundali A4 Complete Report — ${esc(personName)} (11 Pages)</div>
    <div style="display:flex;gap:8px;">
      <button class="tb-btn tb-btn-primary" onclick="window.print()">Save as PDF / Print A4</button>
      <button class="tb-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  ${pages.join('\n')}
</body>
</html>`;
}
