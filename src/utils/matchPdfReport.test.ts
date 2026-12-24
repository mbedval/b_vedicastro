import { describe, expect, it } from 'vitest';
import { computeCoupleDynamics } from '../astro/coupleDynamics';
import { enrichMatchDoshas } from '../astro/doshas';
import { calculateKundali } from '../astro/kundali';
import { calculateMatchFromInputs } from '../astro/matchmaking';
import { computeRelationshipSynastry } from '../astro/relationshipSynastry';
import { buildCoupleMatchPdfHtml, buildRelationshipPdfHtml } from './matchPdfReport';

const PURUSH = {
  name: 'mukesh', // intentionally lowercase to verify Name Case
  date: '1980-05-17',
  time: '08:50:00',
  placeLabel: 'Nawalgarh, Rajasthan, India',
  latitude: 27.8518,
  longitude: 75.274,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri' as const,
  nodeType: 'mean' as const,
};

const PRAKRITI = {
  name: 'ananya <script>', // test HTML escaping
  date: '1993-02-09',
  time: '16:20:00',
  placeLabel: 'Pune, Maharashtra, India',
  latitude: 18.5204,
  longitude: 73.8567,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri' as const,
  nodeType: 'mean' as const,
};

describe('A4 Sequential PDF report HTML builder', () => {
  it('builds a 9-page sequential A4 HTML report for Couple Match Making (Purush & Prakriti)', () => {
    const report = calculateMatchFromInputs(PURUSH, PRAKRITI);
    const dynamics = computeCoupleDynamics(report);
    const enrichedDoshas = enrichMatchDoshas(report);
    const html = buildCoupleMatchPdfHtml({ report, dynamics, enrichedDoshas, lang: 'en' });

    const pageCount = (html.match(/<section class="sheet">/g) ?? []).length;
    expect(pageCount).toBe(9);
    expect(html).toContain('size: A4 portrait;');
    expect(html).toContain('Mukesh');
    expect(html).toContain('Page 1 of 9');
    expect(html).toContain('Cover &amp; Input Details');
    expect(html).toContain('Lagna, Moon Rashi, Nakshatra &amp; Mangal Status');
    expect(html).toContain('Dosha Details, Cancellations &amp; Observable Symptoms');
    expect(html).toContain('Romance &amp; Chemistry Analysis');
    expect(html).toContain('Finance &amp; Prosperity Analysis');
    expect(html).toContain('Health &amp; Vitality Compatibility');
    expect(html).toContain('36-Guna Matching Breakdown');
    expect(html).toContain('Strong Agreements vs Disagreement Subjects');
    expect(html).toContain('Page 9 of 9');
    // Verifies HTML escaping prevents raw script tags
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('builds a 6-page sequential A4 HTML report for Non-Couple Relationship Synastry', () => {
    const cA = calculateKundali(PURUSH);
    const cB = calculateKundali({ ...PRAKRITI, name: 'bhavyaa' });
    const synastry = computeRelationshipSynastry(cA, cB, 'father_child');
    const html = buildRelationshipPdfHtml({ synastry, lang: 'en' });

    const pageCount = (html.match(/<section class="sheet">/g) ?? []).length;
    expect(pageCount).toBe(6);
    expect(html).toContain('Father &amp; Child');
    expect(html).toContain('Mukesh');
    expect(html).toContain('Bhavyaa');
    expect(html).toContain('Hard Truths &amp; Friction Risks');
    expect(html).toContain('Cross-Chart Planetary Aspects');
    expect(html).toContain('Mutual House Overlays');
    expect(html).toContain('Page 6 of 6');
  });
});
