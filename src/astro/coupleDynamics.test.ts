import { describe, expect, it } from 'vitest';
import { computeCoupleDynamics } from './coupleDynamics';
import { calculateMatchFromInputs } from './matchmaking';
import type { BirthInput } from './types';

const PURUSH_SAMPLE: BirthInput = {
  name: 'Aarav',
  date: '1990-11-18',
  time: '07:45:00',
  placeLabel: 'Jaipur, Rajasthan, India',
  latitude: 26.9124,
  longitude: 75.7873,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

const PRAKRITI_SAMPLE: BirthInput = {
  name: 'Ananya',
  date: '1993-02-09',
  time: '16:20:00',
  placeLabel: 'Pune, Maharashtra, India',
  latitude: 18.5204,
  longitude: 73.8567,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

describe('Couple dynamics (Romance, Finance, Health, Dosha cancellations & Symptoms)', () => {
  it('computes all 4 couple dimensions with bounded scores and confidence metadata', () => {
    const match = calculateMatchFromInputs(PURUSH_SAMPLE, PRAKRITI_SAMPLE);
    const dyn = computeCoupleDynamics(match);

    expect(dyn.dimensions).toHaveLength(4);
    expect(dyn.dimensions.map((d) => d.id)).toEqual([
      'romance',
      'finance',
      'health',
      'compatibility',
    ]);
    for (const dim of dyn.dimensions) {
      expect(dim.score).toBeGreaterThanOrEqual(5);
      expect(dim.score).toBeLessThanOrEqual(98);
      expect(dim.confidence.score).toBeGreaterThanOrEqual(25);
      expect(dim.confidence.score).toBeLessThanOrEqual(95);
      expect(dim.keyDrivers.length).toBeGreaterThan(0);
    }

    expect(dyn.romanceHighlights.venusHarmony).toContain('Venus');
    expect(dyn.romanceHighlights.d9Harmony).toContain('D9 Navamsa');
  });

  it('produces 7 subject-level comparisons with observable symptom examples and agreement/disagreement lists', () => {
    const match = calculateMatchFromInputs(PURUSH_SAMPLE, PRAKRITI_SAMPLE);
    const dyn = computeCoupleDynamics(match);

    expect(dyn.subjects).toHaveLength(7);
    for (const sub of dyn.subjects) {
      expect(sub.exampleSymptoms.length).toBeGreaterThan(0);
      expect(sub.guidance.length).toBeGreaterThan(0);
      expect(sub.confidence.score).toBeGreaterThanOrEqual(25);
    }
    expect(dyn.agreements.every((a) => a.status === 'agreement')).toBe(true);
    expect(dyn.disagreements.every((d) => d.status === 'disagreement')).toBe(true);
  });

  it('handles identical chart match with strong agreements, active Nadi Dosha symptoms, and mutual Manglik cancellation if present', () => {
    const match = calculateMatchFromInputs(PURUSH_SAMPLE, PURUSH_SAMPLE);
    const dyn = computeCoupleDynamics(match);

    // Same signs across all lords => zero disagreements
    expect(dyn.disagreements).toHaveLength(0);
    expect(dyn.agreements.length).toBeGreaterThanOrEqual(5);

    const nadi = dyn.crossDoshas.find((d) => d.id === 'cd-nadi')!;
    expect(nadi.present).toBe(true);
    expect(nadi.exampleSymptoms.length).toBeGreaterThan(0);

    const manglik = dyn.crossDoshas.find((d) => d.id === 'cd-manglik')!;
    if (manglik.present) {
      expect(manglik.status).toBe('cancelled_by_partner');
    }
  });

  it('stays cleanly computed when Purush and Prakriti roles are swapped', () => {
    const m1 = calculateMatchFromInputs(PURUSH_SAMPLE, PRAKRITI_SAMPLE);
    const m2 = calculateMatchFromInputs(PRAKRITI_SAMPLE, PURUSH_SAMPLE);
    const d1 = computeCoupleDynamics(m1);
    const d2 = computeCoupleDynamics(m2);

    expect(d1.crossDoshas.find((d) => d.id === 'cd-manglik')?.present).toBe(
      d2.crossDoshas.find((d) => d.id === 'cd-manglik')?.present
    );
    expect(d1.dimensions).toHaveLength(4);
    expect(d2.dimensions).toHaveLength(4);
    // Swapping holder label on single-side dosha flips Purush <-> Prakriti cleanly
    const mg1 = d1.crossDoshas.find((d) => d.id === 'cd-manglik')!;
    const mg2 = d2.crossDoshas.find((d) => d.id === 'cd-manglik')!;
    if (mg1.holder === 'purush') expect(mg2.holder).toBe('prakriti');
    if (mg1.holder === 'prakriti') expect(mg2.holder).toBe('purush');
  });

  it('always provides Cross-Partner Dosha cards with explicit holder labels and example symptoms', () => {
    const match = calculateMatchFromInputs(PURUSH_SAMPLE, PRAKRITI_SAMPLE);
    const dyn = computeCoupleDynamics(match);

    expect(dyn.crossDoshas.length).toBeGreaterThanOrEqual(3); // Manglik, Nadi, Bhakoot always present
    for (const cd of dyn.crossDoshas) {
      expect(cd.holderLabel.length).toBeGreaterThan(0);
      expect(cd.cancellationDetail.length).toBeGreaterThan(0);
      expect(cd.exampleSymptoms.length).toBeGreaterThan(0);
      expect(cd.confidence.source.length).toBeGreaterThan(0);
    }
  });
});
