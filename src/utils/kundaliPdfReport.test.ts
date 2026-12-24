import { describe, expect, it } from 'vitest';
import { calculateKundali } from '../astro/kundali';
import { buildKundaliA4PdfHtml } from './kundaliPdfReport';

const MUKESH = calculateKundali({
  name: 'mukesh', // intentionally lowercase to verify Name Case
  date: '1980-05-17',
  time: '08:50:00',
  placeLabel: 'Nawalgarh, Rajasthan, India',
  latitude: 27.8518,
  longitude: 75.274,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
});

describe('Complete Printable A4 Kundali PDF Report builder', () => {
  it('generates 11 sequential A4 pages with D1/D9 SVGs, 120-yr spectrum, MD/AD tables, Ardra matrix & 3 separate remedy tables', () => {
    const html = buildKundaliA4PdfHtml({
      chart: MUKESH,
      lang: 'en',
      todayRefStr: '2026-12-24',
    });

    const pages = (html.match(/<section class="sheet">/g) ?? []).length;
    expect(pages).toBe(11);
    expect(html).toContain('size: A4 portrait;');
    expect(html).toContain('Mukesh');
    expect(html).toContain('Page 1 of 11');
    expect(html).toContain('Page 11 of 11');

    // D1 & D9 inline SVGs
    expect(html).toContain('D1 Rashi Chart');
    expect(html).toContain('D9 Navamsa Chart');
    expect((html.match(/<svg viewBox="0 0 300 300"/g) ?? []).length).toBe(2);

    // 120-year colored phase spectrum + MD/AD separate tables
    expect(html).toContain('120-Year Colored Phase Spectrum &amp; Mahadasha Table');
    expect(html).toContain('spec-seg');
    expect(html).toContain('spec-marker');
    expect(html).toContain('Antardasha Table inside');
    expect(html).toContain('Start Date');
    expect(html).toContain('End Date');

    // Janma Nakshatra × Planet Compatibility (Ardra)
    expect(html).toContain('Janma Nakshatra × Planet Compatibility (Ardra)');

    // 3 separated remedy tables
    expect(html).toContain('Table A: Tithi-Specific Remedies &amp; Sacred Tithis');
    expect(html).toContain('Table B: Day-Specific (Weekday) Remedies');
    expect(html).toContain('Table C: Nakshatra &amp; Planet-Specific Remedies');
    expect(html).toContain('Abhijit Muhurta');
    expect(html).toContain('Rahu Kaal');
    expect(html).toContain('Every Thursday'); // Guru Chandal active for Mukesh
  }, 20000);

  it('escapes HTML safely in user profile name', () => {
    const xssChart = calculateKundali({
      ...MUKESH.input,
      name: 'mukesh <script>alert(1)</script>',
    });
    const html = buildKundaliA4PdfHtml({
      chart: xssChart,
      lang: 'en',
      todayRefStr: '2026-12-24',
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  }, 20000);
});
