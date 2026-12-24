import type { CoupleDynamicsReport } from '../astro/coupleDynamics';
import type { DetectedDosha } from '../astro/doshas';
import type { MatchReport } from '../astro/matchmaking';
import { formatPlanetName, formatProfileName, formatSignName } from '../astro/naming';
import type { DisplayLang } from '../astro/naming';
import { computeNavamsaChart } from '../astro/navamsa';
import type { RelationshipSynastryReport } from '../astro/relationshipSynastry';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtCoords(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}

function pillHtml(label: string, tone: 'good' | 'mid' | 'bad'): string {
  return `<span class="pill pill-${tone}">${esc(label)}</span>`;
}

function baseCss(): string {
  return `
    @page {
      size: A4 portrait;
      margin: 12mm 13mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e9e2d4;
      color: #1e1b33;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      font-size: 9.5pt;
      line-height: 1.42;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 20px;
      background: #1e1b33;
      color: #fffdf8;
      box-shadow: 0 3px 12px rgba(0, 0, 0, 0.22);
    }
    .toolbar-title { font-size: 13px; font-weight: 600; }
    .toolbar-btns { display: flex; gap: 8px; }
    .tb-btn {
      border: 1px solid #c8b28e;
      background: #fffdf8;
      color: #1e1b33;
      border-radius: 6px;
      padding: 6px 14px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .tb-btn-primary {
      background: #9a3412;
      border-color: #9a3412;
      color: #fffdf8;
    }
    .sheet {
      width: 210mm;
      min-height: 297mm;
      margin: 14px auto;
      background: #ffffff;
      padding: 15mm 15mm 14mm;
      box-shadow: 0 8px 28px rgba(30, 27, 51, 0.16);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-after: always;
      break-after: page;
    }
    .sheet:last-of-type {
      page-break-after: auto;
      break-after: auto;
    }
    .page-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      border-bottom: 2px solid #9a3412;
      padding-bottom: 6px;
      margin-bottom: 12px;
    }
    .ph-eyebrow {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #9a3412;
    }
    .ph-title {
      margin: 2px 0 0;
      font-family: Georgia, 'Cormorant Garamond', serif;
      font-size: 18pt;
      font-weight: 700;
      color: #1e1b33;
      line-height: 1.15;
    }
    .ph-meta {
      text-align: right;
      font-size: 8pt;
      color: #5d5669;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
    }
    .page-body { flex: 1; }
    .page-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-top: 1px solid #dfd1b8;
      padding-top: 6px;
      margin-top: 12px;
      font-size: 7.5pt;
      color: #7f778a;
    }
    .cover-hero {
      border: 1.5px solid #c8b28e;
      border-top: 4px solid #9a3412;
      background: #faf4e8;
      border-radius: 8px;
      padding: 16px 18px;
      margin-bottom: 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .cover-names {
      font-family: Georgia, 'Cormorant Garamond', serif;
      font-size: 22pt;
      font-weight: 700;
      color: #1e1b33;
      margin: 2px 0 4px;
    }
    .cover-score-circle {
      min-width: 96px;
      height: 96px;
      border-radius: 50%;
      border: 3px solid #9a3412;
      background: #fffdf8;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .cover-score-val {
      font-family: Georgia, serif;
      font-size: 22pt;
      font-weight: 700;
      line-height: 1;
      color: #1e1b33;
    }
    .cover-score-sub {
      font-size: 7.5pt;
      color: #5d5669;
      margin-top: 2px;
    }
    h3.sec-h {
      font-family: Georgia, serif;
      font-size: 12.5pt;
      color: #1e1b33;
      margin: 12px 0 6px;
      padding-left: 8px;
      border-left: 3px solid #a16207;
    }
    p.lead {
      margin: 0 0 10px;
      color: #3f3a4d;
      font-size: 9.2pt;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0 12px;
      font-size: 8.6pt;
    }
    thead th {
      background: #faf4e8;
      color: #5d5669;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-size: 7.3pt;
      font-weight: 700;
      text-align: left;
      padding: 6px 8px;
      border-top: 1px solid #c8b28e;
      border-bottom: 1.5px solid #c8b28e;
    }
    tbody td {
      padding: 6px 8px;
      border-bottom: 1px solid #eae0cc;
      vertical-align: top;
    }
    tbody tr.hl-row td {
      background: #fdf6e9;
    }
    tbody tr:nth-child(even) td {
      background: #fcfaf4;
    }
    tbody tr.hl-row:nth-child(even) td {
      background: #fdf6e9;
    }
    .mono {
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      font-variant-numeric: tabular-nums;
    }
    .pill {
      display: inline-block;
      padding: 1.5px 7px;
      border-radius: 999px;
      font-size: 7.3pt;
      font-weight: 700;
      white-space: nowrap;
    }
    .pill-good { background: #e2f5e9; color: #166534; border: 1px solid #b8e1c8; }
    .pill-mid  { background: #fbf0d3; color: #a16207; border: 1px solid #ebd599; }
    .pill-bad  { background: #fce8e6; color: #991b1b; border: 1px solid #f0b8b3; }
    .box {
      border: 1px solid #dfd1b8;
      background: #faf4e8;
      border-radius: 7px;
      padding: 10px 12px;
      margin: 8px 0;
    }
    .box-good { border-left: 4px solid #166534; background: #f3faf5; }
    .box-mid  { border-left: 4px solid #a16207; background: #fdf9ec; }
    .box-bad  { border-left: 4px solid #991b1b; background: #fdf3f2; }
    .box-title {
      font-size: 9pt;
      font-weight: 700;
      margin: 0 0 4px;
      color: #1e1b33;
    }
    ul.clean-list {
      margin: 4px 0 0;
      padding-left: 16px;
    }
    ul.clean-list li { margin-bottom: 3px; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin: 8px 0 12px;
    }
    .kpi-cell {
      border: 1px solid #dfd1b8;
      background: #faf4e8;
      border-radius: 7px;
      padding: 8px 10px;
    }
    .kpi-label {
      font-size: 7.2pt;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #7f778a;
      font-weight: 700;
    }
    .kpi-val {
      font-family: Georgia, serif;
      font-size: 16pt;
      font-weight: 700;
      color: #1e1b33;
      margin-top: 2px;
    }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .toc-table td { padding: 4px 8px; }
    .bar-wrap {
      width: 100%;
      height: 7px;
      background: #efe6d5;
      border-radius: 999px;
      overflow: hidden;
      margin-top: 4px;
    }
    .bar-fill { height: 100%; border-radius: 999px; }
    .bar-good { background: #166534; }
    .bar-mid  { background: #a16207; }
    .bar-bad  { background: #991b1b; }
    .small { font-size: 7.8pt; color: #5d5669; }
    @media print {
      html, body { background: #ffffff; }
      .toolbar { display: none !important; }
      .sheet {
        width: auto;
        min-height: 270mm;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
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

function htmlShell(title: string, pagesHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)}</title>
  <style>${baseCss()}</style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-title">${esc(title)} — A4 Print-Ready PDF Preview</div>
    <div class="toolbar-btns">
      <button class="tb-btn tb-btn-primary" onclick="window.print()">Save as PDF / Print A4</button>
      <button class="tb-btn" onclick="window.close()">Close</button>
    </div>
  </div>
  ${pagesHtml}
</body>
</html>`;
}

/**
 * Builds a sequential, print-ready 9-page A4 HTML/PDF report for Couple Match Making
 * (Purush & Prakriti): Input -> Core Summary -> Doshas -> Romance -> Finance -> Health
 * -> Ashtakoota -> Subjects (Agreements/Disagreements) -> Audit & Notes.
 */
export function buildCoupleMatchPdfHtml(params: {
  report: MatchReport;
  dynamics: CoupleDynamicsReport;
  enrichedDoshas: DetectedDosha[];
  lang: DisplayLang;
}): string {
  const { report, dynamics, enrichedDoshas, lang } = params;
  const p = (id: string) => formatPlanetName(id, lang);
  const s = (v: number | string) => formatSignName(v, lang);

  const purushName = formatProfileName(report.partner1.input.name) || 'Purush';
  const prakritiName = formatProfileName(report.partner2.input.name) || 'Prakriti';
  const d9Purush = computeNavamsaChart(report.partner1).chart;
  const d9Prakriti = computeNavamsaChart(report.partner2).chart;
  const generatedOn = new Date().toISOString().slice(0, 10);
  const totalPages = 9;
  const footerLeft = `VedicAstro Match Making Report · ${purushName} (Purush) & ${prakritiName} (Prakriti) · ${generatedOn}`;
  const rightMeta = `${report.partner1.ayanamshaLabel}\n${report.partner1.input.nodeType === 'true' ? 'True' : 'Mean'} Nodes`;

  const pMoon = report.partner1.planets.find((x) => x.id === 'Moon')!;
  const prMoon = report.partner2.planets.find((x) => x.id === 'Moon')!;
  const pSun = report.partner1.planets.find((x) => x.id === 'Sun')!;
  const prSun = report.partner2.planets.find((x) => x.id === 'Sun')!;
  const pVenD9 = d9Purush.planets.find((x) => x.id === 'Venus')!;
  const prVenD9 = d9Prakriti.planets.find((x) => x.id === 'Venus')!;

  const dimById = Object.fromEntries(dynamics.dimensions.map((d) => [d.id, d]));
  const subjById = Object.fromEntries(dynamics.subjects.map((d) => [d.id, d]));

  const toneWord = (t: 'strong' | 'balanced' | 'caution') =>
    t === 'strong' ? 'good' : t === 'balanced' ? 'mid' : 'bad';

  const pages: string[] = [];

  // PAGE 1: Cover & Input Details Table
  pages.push(
    pageWrap({
      eyebrow: 'VedicAstro · Couple Match Making (A4 Report)',
      title: 'Cover & Input Details',
      rightMeta,
      footerLeft,
      pageNum: 1,
      totalPages,
      body: `
        <div class="cover-hero">
          <div>
            <div class="ph-eyebrow">Ashtakoota Milan &amp; Couple Analysis</div>
            <div class="cover-names">${esc(purushName)} &amp; ${esc(prakritiName)}</div>
            <p class="lead" style="margin-bottom:4px;">${esc(report.verdict.description)}</p>
            <div>${pillHtml(`${report.verdict.label} (${report.percentage}%)`, report.verdict.tone === 'excellent' ? 'good' : report.verdict.tone === 'good' ? 'mid' : 'bad')}</div>
          </div>
          <div class="cover-score-circle">
            <div class="cover-score-val">${report.totalPoints}</div>
            <div class="cover-score-sub">/ ${report.maxPoints} Gunas</div>
          </div>
        </div>

        <h3 class="sec-h">Birth &amp; Input Details (Purush &amp; Prakriti)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:26%">Parameter</th>
              <th style="width:37%">${esc(purushName)} (Purush)</th>
              <th style="width:37%">${esc(prakritiName)} (Prakriti)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><strong>Name</strong></td><td>${esc(purushName)}</td><td>${esc(prakritiName)}</td></tr>
            <tr><td><strong>Birth Date</strong></td><td class="mono">${esc(report.partner1.input.date)}</td><td class="mono">${esc(report.partner2.input.date)}</td></tr>
            <tr><td><strong>Local Birth Time</strong></td><td class="mono">${esc(report.partner1.input.time)}</td><td class="mono">${esc(report.partner2.input.time)}</td></tr>
            <tr><td><strong>Place of Birth</strong></td><td>${esc(report.partner1.input.placeLabel)}</td><td>${esc(report.partner2.input.placeLabel)}</td></tr>
            <tr><td><strong>Timezone / Offset</strong></td><td class="mono">${esc(report.partner1.input.timezone)} (${esc(report.partner1.utcOffsetLabel)})</td><td class="mono">${esc(report.partner2.input.timezone)} (${esc(report.partner2.utcOffsetLabel)})</td></tr>
            <tr><td><strong>Coordinates</strong></td><td class="mono">${esc(fmtCoords(report.partner1.input.latitude, report.partner1.input.longitude))}</td><td class="mono">${esc(fmtCoords(report.partner2.input.latitude, report.partner2.input.longitude))}</td></tr>
            <tr><td><strong>UTC Instant</strong></td><td class="mono">${esc(report.partner1.utcDate.toISOString().replace('T', ' ').slice(0, 19))}</td><td class="mono">${esc(report.partner2.utcDate.toISOString().replace('T', ' ').slice(0, 19))}</td></tr>
            <tr><td><strong>Ayanamsha &amp; Nodes</strong></td><td>${esc(report.partner1.ayanamshaLabel)} · ${report.partner1.input.nodeType === 'true' ? 'True' : 'Mean'}</td><td>${esc(report.partner2.ayanamshaLabel)} · ${report.partner2.input.nodeType === 'true' ? 'True' : 'Mean'}</td></tr>
          </tbody>
        </table>

        <h3 class="sec-h">Report Sequence (Table of Contents)</h3>
        <table class="toc-table">
          <thead><tr><th>Page</th><th>Section</th><th>Contents</th></tr></thead>
          <tbody>
            <tr><td class="mono"><strong>Page 1</strong></td><td>Cover &amp; Input Details</td><td>Birth inputs for Purush &amp; Prakriti, Ashtakoota verdict</td></tr>
            <tr><td class="mono"><strong>Page 2</strong></td><td>Core Chart Summary</td><td>Lagna, Moon Rashi, Nakshatra, Mangal &amp; 9-Graha comparison</td></tr>
            <tr><td class="mono"><strong>Page 3</strong></td><td>Dosha Detail &amp; Cancellations</td><td>Cross-partner cancellations, holders &amp; observable symptoms</td></tr>
            <tr><td class="mono"><strong>Page 4</strong></td><td>Romance &amp; Chemistry</td><td>Venus/Mars synastry, D9 Navamsa, Yoni &amp; intimacy patterns</td></tr>
            <tr><td class="mono"><strong>Page 5</strong></td><td>Finance &amp; Prosperity</td><td>2nd/11th lords, Jupiter, Bhakoot 2/12 &amp; money mindset</td></tr>
            <tr><td class="mono"><strong>Page 6</strong></td><td>Health &amp; Vitality</td><td>Nadi balance, Tara, Lagna/Sun/Moon &amp; Manglik energy</td></tr>
            <tr><td class="mono"><strong>Page 7</strong></td><td>Ashtakoota 36-Guna Table</td><td>Detailed scores across all 8 Kootas</td></tr>
            <tr><td class="mono"><strong>Page 8</strong></td><td>Agreements vs Disagreements</td><td>7 life subjects with example friction symptoms &amp; tips</td></tr>
            <tr><td class="mono"><strong>Page 9</strong></td><td>Method &amp; Confidence Audit</td><td>Classical sources, cusp caveats &amp; disclaimer</td></tr>
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 2: Lagna, Moon Rashi, Nakshatra, Mangal Status & 9-Graha Table
  pages.push(
    pageWrap({
      eyebrow: 'Page 2 · Core Astrological Summary',
      title: 'Lagna, Moon Rashi, Nakshatra & Mangal Status',
      rightMeta,
      footerLeft,
      pageNum: 2,
      totalPages,
      body: `
        <table>
          <thead>
            <tr>
              <th style="width:26%">Astrological Factor</th>
              <th style="width:37%">${esc(purushName)} (Purush)</th>
              <th style="width:37%">${esc(prakritiName)} (Prakriti)</th>
            </tr>
          </thead>
          <tbody>
            <tr class="hl-row"><td><strong>Lagna (Ascendant)</strong></td><td>${esc(s(report.partner1.lagna.signIndex))} <span class="mono">(${esc(report.partner1.lagna.dmsInSign.short)})</span></td><td>${esc(s(report.partner2.lagna.signIndex))} <span class="mono">(${esc(report.partner2.lagna.dmsInSign.short)})</span></td></tr>
            <tr><td><strong>Lagna Lord</strong></td><td>${esc(p(report.partner1.lagna.signLord))}</td><td>${esc(p(report.partner2.lagna.signLord))}</td></tr>
            <tr class="hl-row"><td><strong>Moon Sign (Rashi)</strong></td><td>${esc(s(pMoon.signIndex))} <span class="mono">(${esc(pMoon.dmsInSign.short)})</span></td><td>${esc(s(prMoon.signIndex))} <span class="mono">(${esc(prMoon.dmsInSign.short)})</span></td></tr>
            <tr><td><strong>Moon Lord</strong></td><td>${esc(p(pMoon.signLord))}</td><td>${esc(p(prMoon.signLord))}</td></tr>
            <tr class="hl-row"><td><strong>Janma Nakshatra</strong></td><td>${esc(pMoon.nakshatraName)} (Pada ${pMoon.pada})</td><td>${esc(prMoon.nakshatraName)} (Pada ${prMoon.pada})</td></tr>
            <tr><td><strong>Nakshatra Lord</strong></td><td>${esc(p(pMoon.nakshatraLord))}</td><td>${esc(p(prMoon.nakshatraLord))}</td></tr>
            <tr><td><strong>Sun Sign</strong></td><td>${esc(s(pSun.signIndex))} (H${pSun.house})</td><td>${esc(s(prSun.signIndex))} (H${prSun.house})</td></tr>
            <tr class="hl-row">
              <td><strong>Mangal (Kuja) Status</strong></td>
              <td>${report.manglik.partner1.isManglikLagna ? pillHtml(`Manglik · Mars H${report.manglik.partner1.marsHouseLagna}`, 'bad') : pillHtml(`Non-Manglik · Mars H${report.manglik.partner1.marsHouseLagna}`, 'good')}</td>
              <td>${report.manglik.partner2.isManglikLagna ? pillHtml(`Manglik · Mars H${report.manglik.partner2.marsHouseLagna}`, 'bad') : pillHtml(`Non-Manglik · Mars H${report.manglik.partner2.marsHouseLagna}`, 'good')}</td>
            </tr>
            <tr><td><strong>Mangal (from Moon)</strong></td><td>${report.manglik.partner1.isManglikMoon ? 'Manglik' : 'Clear'} (H${report.manglik.partner1.marsHouseMoon})</td><td>${report.manglik.partner2.isManglikMoon ? 'Manglik' : 'Clear'} (H${report.manglik.partner2.marsHouseMoon})</td></tr>
            <tr><td><strong>D9 Navamsa Lagna</strong></td><td>${esc(s(d9Purush.lagna.signIndex))}</td><td>${esc(s(d9Prakriti.lagna.signIndex))}</td></tr>
            <tr><td><strong>D9 Navamsa Venus</strong></td><td>${esc(s(pVenD9.signIndex))} (H${pVenD9.house})</td><td>${esc(s(prVenD9.signIndex))} (H${prVenD9.house})</td></tr>
          </tbody>
        </table>

        <h3 class="sec-h">Cross-Chart Planetary Placements &amp; Friendship (9 Grahas)</h3>
        <table>
          <thead>
            <tr>
              <th>Graha</th>
              <th>${esc(purushName)} (Sign / H / Lord)</th>
              <th>${esc(prakritiName)} (Sign / H / Lord)</th>
              <th>Axis</th>
              <th>Harmony</th>
            </tr>
          </thead>
          <tbody>
            ${report.planetComparisons
              .map((r) => {
                const t = r.harmony === 'same' || r.harmony === 'friendly' || r.harmony === 'mixed-friendly' ? 'good' : r.harmony === 'neutral' ? 'mid' : 'bad';
                return `<tr>
                  <td><strong>${esc(p(r.label))}</strong></td>
                  <td>${esc(s(r.partner1Sign))} H${r.partner1House} (${esc(p(r.partner1Lord))})</td>
                  <td>${esc(s(r.partner2Sign))} H${r.partner2House} (${esc(p(r.partner2Lord))})</td>
                  <td class="mono">${esc(r.relativeAxis)}</td>
                  <td>${pillHtml(r.harmonyLabel, t)}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 3: Dosha Details & Cross-Partner Cancellations
  pages.push(
    pageWrap({
      eyebrow: 'Page 3 · Dosha & Cancellation Analysis',
      title: 'Dosha Details, Cancellations & Observable Symptoms',
      rightMeta,
      footerLeft,
      pageNum: 3,
      totalPages,
      body: `
        <h3 class="sec-h">Classical Cross-Partner Dosha Matrix</h3>
        ${dynamics.crossDoshas
          .map((d) => {
            const cls = d.status === 'clear' || d.status === 'cancelled_by_partner' ? 'box-good' : d.status === 'active' ? 'box-bad' : 'box-mid';
            const pillTone = cls === 'box-good' ? 'good' : cls === 'box-bad' ? 'bad' : 'mid';
            return `<div class="box ${cls}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div class="box-title">${esc(d.name)} <span class="small">(${esc(d.holderLabel)})</span></div>
                <div>${pillHtml(`${d.confidence.score}% conf.`, d.confidence.level === 'high' ? 'good' : d.confidence.level === 'moderate' ? 'mid' : 'bad')} ${pillHtml(d.statusLabel, pillTone)}</div>
              </div>
              <div style="font-size:8.4pt;margin:2px 0;"><strong>Detail:</strong> ${esc(d.summary)}</div>
              <div style="font-size:8.4pt;margin:2px 0;"><strong>Cancellation Check:</strong> ${esc(d.cancellationDetail)}</div>
              <div style="font-size:8.2pt;margin-top:4px;"><strong>Example Observable Symptoms:</strong></div>
              <ul class="clean-list" style="font-size:8.1pt;">${d.exampleSymptoms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
              <div class="small" style="margin-top:3px;"><strong>Guidance:</strong> ${esc(d.guidance)}</div>
            </div>`;
          })
          .join('')}

        ${
          enrichedDoshas.filter((x) => x.present).length > 0
            ? `<h3 class="sec-h">Summary of Enriched Match Dosha Flags</h3>
               <table>
                 <thead><tr><th>Dosha</th><th>Effective State</th><th>Verdict</th></tr></thead>
                 <tbody>
                   ${enrichedDoshas
                     .filter((x) => x.present)
                     .map((x) => {
                       const tone = x.effectiveState === 'cancelled' || x.effectiveState === 'clear' ? 'good' : x.effectiveState === 'partial' ? 'mid' : 'bad';
                       return `<tr><td><strong>${esc(x.knowledge.name)}</strong></td><td>${pillHtml(x.effectiveState.toUpperCase(), tone)}</td><td>${esc(x.conclusionHeadline)}</td></tr>`;
                     })
                     .join('')}
                 </tbody>
               </table>`
            : ''
        }
      `,
    })
  );

  // PAGE 4: Romance Detail
  const rom = dimById.romance;
  const romSub = subjById['subj-romance'];
  pages.push(
    pageWrap({
      eyebrow: 'Page 4 · Prema & Shukra Yoga',
      title: 'Romance & Chemistry Analysis',
      rightMeta,
      footerLeft,
      pageNum: 4,
      totalPages,
      body: `
        <div class="kpi-grid">
          <div class="kpi-cell">
            <div class="kpi-label">Romance Score</div>
            <div class="kpi-val mono">${rom.score}/100</div>
            <div class="bar-wrap"><div class="bar-fill bar-${toneWord(rom.tone)}" style="width:${rom.score}%"></div></div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Confidence</div>
            <div class="kpi-val mono">${rom.confidence.score}%</div>
            <div class="small">${esc(rom.confidence.label)}</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Subject Status</div>
            <div style="margin-top:6px;">${pillHtml(romSub.status === 'agreement' ? 'Strong Agreement' : romSub.status === 'mixed' ? 'Mixed / Negotiable' : 'Disagreement Risk', romSub.status === 'agreement' ? 'good' : romSub.status === 'mixed' ? 'mid' : 'bad')}</div>
            <div class="small" style="margin-top:4px;">Yoni &amp; Vashya included</div>
          </div>
        </div>

        <p class="lead">${esc(rom.summary)}</p>

        <h3 class="sec-h">Planetary &amp; Navamsa Romance Drivers</h3>
        <table>
          <thead><tr><th>Factor</th><th>Purush ↔ Prakriti Observation</th></tr></thead>
          <tbody>
            <tr><td><strong>Venus–Venus Harmony</strong></td><td>${esc(dynamics.romanceHighlights.venusHarmony)}</td></tr>
            <tr><td><strong>Mars–Venus Cross Pull</strong></td><td>${esc(dynamics.romanceHighlights.marsVenusSpark)}</td></tr>
            <tr><td><strong>D9 Navamsa Core</strong></td><td>${esc(dynamics.romanceHighlights.d9Harmony)}</td></tr>
            <tr><td><strong>Yoni &amp; Vashya Kootas</strong></td><td>${esc(dynamics.romanceHighlights.yoniVashyaNote)}</td></tr>
            ${rom.keyDrivers.map((k, i) => `<tr><td><strong>Driver ${i + 1}</strong></td><td>${esc(k)}</td></tr>`).join('')}
          </tbody>
        </table>

        <div class="box box-${romSub.status === 'agreement' ? 'good' : romSub.status === 'mixed' ? 'mid' : 'bad'}">
          <div class="box-title">${romSub.status === 'agreement' ? 'What Couples Typically Experience' : 'Example Symptoms if Romantic Friction Appears'}</div>
          <ul class="clean-list">${romSub.exampleSymptoms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <p class="small" style="margin:6px 0 0;"><strong>Alignment Tip:</strong> ${esc(romSub.guidance)}</p>
        </div>
      `,
    })
  );

  // PAGE 5: Finance Detail
  const fin = dimById.finance;
  const finSub = subjById['subj-money'];
  pages.push(
    pageWrap({
      eyebrow: 'Page 5 · Dhana & Labha Samanya',
      title: 'Finance & Prosperity Analysis',
      rightMeta,
      footerLeft,
      pageNum: 5,
      totalPages,
      body: `
        <div class="kpi-grid">
          <div class="kpi-cell">
            <div class="kpi-label">Finance Score</div>
            <div class="kpi-val mono">${fin.score}/100</div>
            <div class="bar-wrap"><div class="bar-fill bar-${toneWord(fin.tone)}" style="width:${fin.score}%"></div></div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Confidence</div>
            <div class="kpi-val mono">${fin.confidence.score}%</div>
            <div class="small">${esc(fin.confidence.label)}</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Money Alignment</div>
            <div style="margin-top:6px;">${pillHtml(finSub.status === 'agreement' ? 'Strong Agreement' : finSub.status === 'mixed' ? 'Mixed / Negotiable' : 'Disagreement Risk', finSub.status === 'agreement' ? 'good' : finSub.status === 'mixed' ? 'mid' : 'bad')}</div>
            <div class="small" style="margin-top:4px;">Basis: H2, H11 &amp; Jupiter</div>
          </div>
        </div>

        <p class="lead">${esc(fin.summary)}</p>

        <h3 class="sec-h">Wealth, Savings &amp; Risk Drivers</h3>
        <table>
          <thead><tr><th>Factor</th><th>Finding</th></tr></thead>
          <tbody>
            ${fin.keyDrivers.map((d, i) => `<tr><td><strong>Financial Driver ${i + 1}</strong></td><td>${esc(d)}</td></tr>`).join('')}
            <tr><td><strong>Subject Basis</strong></td><td>${esc(finSub.basis)}</td></tr>
            <tr><td><strong>Why It Reads This Way</strong></td><td>${esc(finSub.whyText)}</td></tr>
          </tbody>
        </table>

        <div class="box box-${finSub.status === 'agreement' ? 'good' : finSub.status === 'mixed' ? 'mid' : 'bad'}">
          <div class="box-title">${finSub.status === 'agreement' ? 'Typical Financial Dynamic' : 'Example Symptoms of Financial Friction'}</div>
          <ul class="clean-list">${finSub.exampleSymptoms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <p class="small" style="margin:6px 0 0;"><strong>Alignment Tip:</strong> ${esc(finSub.guidance)}</p>
        </div>
      `,
    })
  );

  // PAGE 6: Health Detail
  const hlt = dimById.health;
  pages.push(
    pageWrap({
      eyebrow: 'Page 6 · Arogya & Nadi Balance',
      title: 'Health & Vitality Compatibility',
      rightMeta,
      footerLeft,
      pageNum: 6,
      totalPages,
      body: `
        <div class="kpi-grid">
          <div class="kpi-cell">
            <div class="kpi-label">Health Balance Score</div>
            <div class="kpi-val mono">${hlt.score}/100</div>
            <div class="bar-wrap"><div class="bar-fill bar-${toneWord(hlt.tone)}" style="width:${hlt.score}%"></div></div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Confidence</div>
            <div class="kpi-val mono">${hlt.confidence.score}%</div>
            <div class="small">${esc(hlt.confidence.label)}</div>
          </div>
          <div class="kpi-cell">
            <div class="kpi-label">Nadi Status</div>
            <div style="margin-top:6px;">${pillHtml(report.doshas.find((d) => d.id === 'nadi')!.summary, report.doshas.find((d) => d.id === 'nadi')!.present && !report.doshas.find((d) => d.id === 'nadi')!.cancelled ? 'bad' : 'good')}</div>
          </div>
        </div>

        <p class="lead">${esc(hlt.summary)}</p>

        <h3 class="sec-h">Vitality &amp; Constitutional Drivers</h3>
        <table>
          <thead><tr><th>Factor</th><th>Purush &amp; Prakriti Observation</th></tr></thead>
          <tbody>
            ${hlt.keyDrivers.map((d, i) => `<tr><td><strong>Health Factor ${i + 1}</strong></td><td>${esc(d)}</td></tr>`).join('')}
          </tbody>
        </table>

        <div class="box box-mid">
          <div class="box-title">Important Medical &amp; Vedic Distinction</div>
          <p style="margin:0;font-size:8.6pt;">Traditional Nadi Koota reflects Ayurvedic constitutional pairing (Vata / Pitta / Kapha) and energy pacing — it is <strong>not</strong> a medical diagnosis or genetic screening. Always pair traditional Vedic insight with standard preventive health care.</p>
        </div>
      `,
    })
  );

  // PAGE 7: Ashtakoota 36-Guna Table
  pages.push(
    pageWrap({
      eyebrow: 'Page 7 · Traditional Ashtakoota Milan',
      title: '36-Guna Matching Breakdown',
      rightMeta,
      footerLeft,
      pageNum: 7,
      totalPages,
      body: `
        <table>
          <thead>
            <tr>
              <th>Koota</th>
              <th>${esc(purushName)}</th>
              <th>${esc(prakritiName)}</th>
              <th>Score</th>
              <th>Status</th>
              <th>Observation</th>
            </tr>
          </thead>
          <tbody>
            ${report.kootas
              .map((k) => {
                const t = k.status === 'matched' ? 'good' : k.status === 'partial' ? 'mid' : 'bad';
                return `<tr>
                  <td><strong>${esc(k.name)}</strong><div class="small">${esc(k.aspect)}</div></td>
                  <td>${esc(k.partner1Value)}</td>
                  <td>${esc(k.partner2Value)}</td>
                  <td class="mono"><strong>${k.points}</strong> / ${k.maxPoints}</td>
                  <td>${pillHtml(k.status.toUpperCase(), t)}</td>
                  <td>${esc(k.explanation)}</td>
                </tr>`;
              })
              .join('')}
            <tr class="hl-row">
              <td colspan="3"><strong>Total Ashtakoota Score</strong></td>
              <td class="mono"><strong>${report.totalPoints} / ${report.maxPoints}</strong></td>
              <td colspan="2">${pillHtml(`${report.verdict.label} (${report.percentage}%)`, report.verdict.tone === 'excellent' ? 'good' : report.verdict.tone === 'good' ? 'mid' : 'bad')}</td>
            </tr>
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 8: Agreements vs Disagreements (All 7 Life Subjects)
  pages.push(
    pageWrap({
      eyebrow: 'Page 8 · Compatibility Subject Map',
      title: 'Strong Agreements vs Disagreement Subjects',
      rightMeta,
      footerLeft,
      pageNum: 8,
      totalPages,
      body: `
        <div class="two-col" style="margin-bottom:10px;">
          <div class="box box-good">
            <div class="box-title">Strong Agreement (${dynamics.agreements.length})</div>
            ${dynamics.agreements.length ? `<ul class="clean-list">${dynamics.agreements.map((a) => `<li><strong>${esc(a.subject)}</strong> (${a.score}/100)</li>`).join('')}</ul>` : '<p class="small">None strictly above 66 — relies on balanced compromise.</p>'}
          </div>
          <div class="box box-bad">
            <div class="box-title">Strong Disagreement / Risk (${dynamics.disagreements.length})</div>
            ${dynamics.disagreements.length ? `<ul class="clean-list">${dynamics.disagreements.map((d) => `<li><strong>${esc(d.subject)}</strong> (${d.score}/100)</li>`).join('')}</ul>` : '<p class="small">No severe subject clashes below 46.</p>'}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width:20%">Subject</th>
              <th style="width:12%">Score</th>
              <th style="width:36%">Example Symptoms / Pattern</th>
              <th style="width:32%">Alignment Tip</th>
            </tr>
          </thead>
          <tbody>
            ${dynamics.subjects
              .map((sub) => {
                const t = sub.status === 'agreement' ? 'good' : sub.status === 'mixed' ? 'mid' : 'bad';
                return `<tr>
                  <td><strong>${esc(sub.subject)}</strong><div class="small">${esc(sub.basis)}</div></td>
                  <td><div class="mono"><strong>${sub.score}/100</strong></div>${pillHtml(sub.status === 'agreement' ? 'Agree' : sub.status === 'mixed' ? 'Mixed' : 'Clash', t)}</td>
                  <td><ul class="clean-list" style="font-size:7.9pt;margin:0;">${sub.exampleSymptoms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></td>
                  <td style="font-size:8pt;">${esc(sub.guidance)}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 9: Method, Confidence Audit & Disclaimer
  pages.push(
    pageWrap({
      eyebrow: 'Page 9 · Audit & Reference',
      title: 'Methodology, Confidence Notes & Disclaimer',
      rightMeta,
      footerLeft,
      pageNum: 9,
      totalPages,
      body: `
        <h3 class="sec-h">Classical Sources &amp; Calculation Basis</h3>
        <ul class="clean-list">
          <li><strong>Ashtakoota Milan:</strong> Standard 36-point North Indian ordering (Varna, Vashya, Tara, Yoni, Graha Maitri, Gana, Bhakoot, Nadi) with <strong>Purush</strong> evaluated first and <strong>Prakriti</strong> second.</li>
          <li><strong>D1 Rashi &amp; D9 Navamsa:</strong> VSOP87/ELP2000 sidereal ephemeris with ${esc(report.partner1.ayanamshaLabel)} ayanamsha, Whole-Sign houses, and ${report.partner1.input.nodeType === 'true' ? 'True osculating' : 'Mean'} lunar nodes.</li>
          <li><strong>Naisargika Maitri &amp; Bhava Lords:</strong> <em>Brihat Parashara Hora Shastra</em> Ch. 3; Kuja/Manglik &amp; cancellation checks per <em>Muhurta Chintamani</em> &amp; classical commentaries.</li>
        </ul>

        <h3 class="sec-h">Confidence &amp; Sensitivity Audit Notes</h3>
        <div class="box box-mid">
          <ul class="clean-list">${dynamics.auditNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
        </div>

        <h3 class="sec-h">Disclaimer</h3>
        <p class="lead">This VedicAstro A4 report is generated locally for personal research, traditional study, and mindful reflection. Astrological patterns describe possible tendencies — never guaranteed outcomes, medical diagnoses, legal conclusions, or financial advice. Mutual respect, honest communication, and real-world compatibility remain paramount.</p>
      `,
    })
  );

  return htmlShell(`Match Making A4 Report — ${purushName} & ${prakritiName}`, pages.join('\n'));
}

/**
 * Builds a sequential, print-ready 6-page A4 HTML/PDF report for Non-Couple Relationship
 * Synastry (Father & Child H9, Mother & Child H4, Sibling H3, Friend H11).
 */
export function buildRelationshipPdfHtml(params: {
  synastry: RelationshipSynastryReport;
  lang: DisplayLang;
}): string {
  const { synastry, lang } = params;
  const p = (id: string) => formatPlanetName(id, lang);
  const s = (v: number | string) => formatSignName(v, lang);
  const generatedOn = new Date().toISOString().slice(0, 10);
  const totalPages = 6;
  const footerLeft = `VedicAstro ${synastry.meta.label} Synastry Report · ${synastry.nameA} & ${synastry.nameB} · ${generatedOn}`;
  const rightMeta = `${synastry.chartA.ayanamshaLabel}\nH${synastry.meta.primaryHouse} / H${synastry.meta.secondaryHouse}`;

  const pages: string[] = [];

  // PAGE 1: Cover & Input Details
  pages.push(
    pageWrap({
      eyebrow: `VedicAstro · ${synastry.meta.label} Research Report`,
      title: 'Cover & Input Details',
      rightMeta,
      footerLeft,
      pageNum: 1,
      totalPages,
      body: `
        <div class="cover-hero">
          <div>
            <div class="ph-eyebrow">${esc(synastry.meta.sanskritLabel)}</div>
            <div class="cover-names">${esc(synastry.nameA)} &amp; ${esc(synastry.nameB)}</div>
            <p class="lead" style="margin-bottom:4px;">${esc(synastry.bluntVerdict)}</p>
            <div>${pillHtml(synastry.verdictLabel, synastry.verdictTone === 'strong' ? 'good' : synastry.verdictTone === 'mixed' ? 'mid' : 'bad')} ${pillHtml(`${synastry.overallConfidence.score}% conf.`, synastry.overallConfidence.level === 'high' ? 'good' : synastry.overallConfidence.level === 'moderate' ? 'mid' : 'bad')}</div>
          </div>
          <div class="cover-score-circle">
            <div class="cover-score-val">${synastry.overallScore}</div>
            <div class="cover-score-sub">/ 100</div>
          </div>
        </div>

        <h3 class="sec-h">Birth &amp; Role Input Details</h3>
        <table>
          <thead><tr><th>Parameter</th><th>${esc(synastry.nameA)} (${esc(synastry.meta.roleALabel)})</th><th>${esc(synastry.nameB)} (${esc(synastry.meta.roleBLabel)})</th></tr></thead>
          <tbody>
            <tr><td><strong>Name</strong></td><td>${esc(synastry.nameA)}</td><td>${esc(synastry.nameB)}</td></tr>
            <tr><td><strong>Role</strong></td><td>${esc(synastry.meta.roleALabel)}</td><td>${esc(synastry.meta.roleBLabel)}</td></tr>
            <tr><td><strong>Birth Date / Time</strong></td><td class="mono">${esc(synastry.chartA.input.date)} ${esc(synastry.chartA.input.time)}</td><td class="mono">${esc(synastry.chartB.input.date)} ${esc(synastry.chartB.input.time)}</td></tr>
            <tr><td><strong>Place</strong></td><td>${esc(synastry.chartA.input.placeLabel)}</td><td>${esc(synastry.chartB.input.placeLabel)}</td></tr>
            <tr><td><strong>Lagna</strong></td><td>${esc(s(synastry.chartA.lagna.signIndex))}</td><td>${esc(s(synastry.chartB.lagna.signIndex))}</td></tr>
            <tr><td><strong>Moon &amp; Star</strong></td><td>${esc(s(synastry.chartA.planets.find((x) => x.id === 'Moon')!.signIndex))} (${esc(synastry.chartA.planets.find((x) => x.id === 'Moon')!.nakshatraName)})</td><td>${esc(s(synastry.chartB.planets.find((x) => x.id === 'Moon')!.signIndex))} (${esc(synastry.chartB.planets.find((x) => x.id === 'Moon')!.nakshatraName)})</td></tr>
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 2: House Lords & Focus Houses
  pages.push(
    pageWrap({
      eyebrow: 'Page 2 · Core Structure',
      title: `Focus Houses (H${synastry.meta.primaryHouse}/H${synastry.meta.secondaryHouse}) & House Lords`,
      rightMeta,
      footerLeft,
      pageNum: 2,
      totalPages,
      body: `
        <div class="box box-mid">
          <div class="box-title">Focus House Overlay Highlights</div>
          <ul class="clean-list">${synastry.focusHouseSummary.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
        <h3 class="sec-h">Key Functional House Lord Compatibility</h3>
        <table>
          <thead><tr><th>Comparison</th><th>${esc(synastry.nameA)} Lord</th><th>${esc(synastry.nameB)} Lord</th><th>Status</th><th>Detail</th></tr></thead>
          <tbody>
            ${synastry.lordComparisons
              .map((lc) => `<tr>
                <td><strong>${esc(lc.label)}</strong></td>
                <td>${esc(p(lc.lordA))}</td>
                <td>${esc(p(lc.lordB))}</td>
                <td>${pillHtml(lc.tone.toUpperCase(), lc.tone === 'supportive' ? 'good' : lc.tone === 'friction' ? 'bad' : 'mid')}</td>
                <td>${esc(lc.relationLabel)}</td>
              </tr>`)
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 3: Blunt Assessment (Sub-scores, Hard Truths & Strengths)
  pages.push(
    pageWrap({
      eyebrow: 'Page 3 · Honest Research Assessment',
      title: 'Sub-Scores, Hard Truths & Real Strengths',
      rightMeta,
      footerLeft,
      pageNum: 3,
      totalPages,
      body: `
        <div class="kpi-grid" style="grid-template-columns:repeat(2,1fr);">
          ${synastry.subScores
            .map((sc) => `<div class="kpi-cell">
              <div class="kpi-label">${esc(sc.label)}</div>
              <div class="kpi-val mono">${sc.score}/100</div>
              <div class="bar-wrap"><div class="bar-fill bar-${sc.tone === 'good' ? 'good' : sc.tone === 'mixed' ? 'mid' : 'bad'}" style="width:${sc.score}%"></div></div>
              <div class="small" style="margin-top:4px;">${esc(sc.detail)}</div>
            </div>`)
            .join('')}
        </div>
        <div class="box box-bad">
          <div class="box-title">Hard Truths &amp; Friction Risks (Unvarnished)</div>
          <ul class="clean-list">${synastry.hardTruths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
        <div class="box box-good">
          <div class="box-title">Real Strengths &amp; Support</div>
          <ul class="clean-list">${synastry.realStrengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
      `,
    })
  );

  // PAGE 4: Parashari Graha Drishti Aspects Table
  pages.push(
    pageWrap({
      eyebrow: 'Page 4 · Parashari Graha Drishti',
      title: 'Cross-Chart Planetary Aspects',
      rightMeta,
      footerLeft,
      pageNum: 4,
      totalPages,
      body: `
        <p class="lead">Showing top ${Math.min(26, synastry.aspects.length)} prioritized aspects (exact/tight orbs and key karakas first). *Rahu/Ketu 5th/9th carry lower confidence.</p>
        <table>
          <thead><tr><th>Aspect Pair</th><th>Drishti</th><th>Orb</th><th>Tone</th><th>Honest Note</th></tr></thead>
          <tbody>
            ${synastry.aspects
              .slice(0, 26)
              .map((a) => `<tr>
                <td><strong>${esc(a.fromName)}'s ${esc(p(a.fromPlanet))}</strong> → <strong>${esc(a.toName)}'s ${esc(p(a.toPlanet))}</strong></td>
                <td>${esc(a.aspectLabel)}</td>
                <td class="mono">${a.orbDeg.toFixed(1)}°</td>
                <td>${pillHtml(a.tone, a.tone === 'supportive' ? 'good' : a.tone === 'friction' ? 'bad' : 'mid')}</td>
                <td style="font-size:7.9pt;">${esc(a.bluntNote)}</td>
              </tr>`)
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 5: Both-Direction House Overlays
  pages.push(
    pageWrap({
      eyebrow: 'Page 5 · Whole-Sign House Overlays',
      title: 'Mutual House Overlays (Both Directions)',
      rightMeta,
      footerLeft,
      pageNum: 5,
      totalPages,
      body: `
        <h3 class="sec-h">${esc(synastry.nameA)}'s Planets in ${esc(synastry.nameB)}'s Houses</h3>
        <table>
          <thead><tr><th>Planet</th><th>Sign</th><th>In H</th><th>Tone</th><th>Meaning</th></tr></thead>
          <tbody>
            ${synastry.overlaysAInB
              .map((r) => `<tr class="${r.isFocusHouse ? 'hl-row' : ''}"><td><strong>${esc(p(r.fromPlanet))}</strong></td><td>${esc(s(r.fromSign))}</td><td class="mono"><strong>H${r.intoHouseOther}</strong></td><td>${pillHtml(r.tone, r.tone === 'supportive' ? 'good' : r.tone === 'friction' ? 'bad' : 'mid')}</td><td style="font-size:7.8pt;">${esc(r.interpretation)}</td></tr>`)
              .join('')}
          </tbody>
        </table>
        <h3 class="sec-h">${esc(synastry.nameB)}'s Planets in ${esc(synastry.nameA)}'s Houses</h3>
        <table>
          <thead><tr><th>Planet</th><th>Sign</th><th>In H</th><th>Tone</th><th>Meaning</th></tr></thead>
          <tbody>
            ${synastry.overlaysBInA
              .map((r) => `<tr class="${r.isFocusHouse ? 'hl-row' : ''}"><td><strong>${esc(p(r.fromPlanet))}</strong></td><td>${esc(s(r.fromSign))}</td><td class="mono"><strong>H${r.intoHouseOther}</strong></td><td>${pillHtml(r.tone, r.tone === 'supportive' ? 'good' : r.tone === 'friction' ? 'bad' : 'mid')}</td><td style="font-size:7.8pt;">${esc(r.interpretation)}</td></tr>`)
              .join('')}
          </tbody>
        </table>
      `,
    })
  );

  // PAGE 6: Audit & Disclaimer
  pages.push(
    pageWrap({
      eyebrow: 'Page 6 · Audit & Caveats',
      title: 'Research Methodology & Limitations',
      rightMeta,
      footerLeft,
      pageNum: 6,
      totalPages,
      body: `
        <div class="box box-mid">
          <div class="box-title">Audit Notes</div>
          <ul class="clean-list">${synastry.auditNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
        </div>
        <p class="lead" style="margin-top:10px;">Generated locally for research and traditional Vedic study. Marriage-specific Ashtakoota Kootas (Nadi, Yoni, Manglik) are intentionally excluded from non-couple relationship reports.</p>
      `,
    })
  );

  return htmlShell(`${synastry.meta.label} A4 Report — ${synastry.nameA} & ${synastry.nameB}`, pages.join('\n'));
}

/**
 * Opens the print-ready A4 PDF report in a dedicated preview window (triggers Chrome/Edge/Safari native Save as PDF).
 */
export function openA4PdfPreviewWindow(html: string): boolean {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=960,height=900');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  return true;
}
