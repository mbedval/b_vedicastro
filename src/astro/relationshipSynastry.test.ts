import { describe, expect, it } from 'vitest';
import { calculateKundali } from './kundali';
import { computeRelationshipSynastry } from './relationshipSynastry';

const MUKESH = calculateKundali({
  name: 'mukesh', // intentionally lowercase to verify Name Case normalization
  date: '1980-05-17',
  time: '08:50:00',
  placeLabel: 'Nawalgarh, Rajasthan, India',
  latitude: 27.8518,
  longitude: 75.274,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
});

const SAMPLE_CHILD = calculateKundali({
  name: 'bhavyaa',
  date: '2008-09-10',
  time: '11:20:00',
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
});

describe('Relationship Synastry (House Overlays & Parashari Graha Drishti)', () => {
  it('analyzes Father & Child (H9/H5) with Name Case, both-direction overlays & blunt output', () => {
    const rep = computeRelationshipSynastry(MUKESH, SAMPLE_CHILD, 'father_child');
    expect(rep.nameA).toBe('Mukesh');
    expect(rep.nameB).toBe('Bhavyaa');
    expect(rep.meta.primaryHouse).toBe(9);
    expect(rep.meta.secondaryHouse).toBe(5);
    expect(rep.overlaysAInB).toHaveLength(9);
    expect(rep.overlaysBInA).toHaveLength(9);
    expect(rep.overallScore).toBeGreaterThanOrEqual(5);
    expect(rep.overallScore).toBeLessThanOrEqual(98);
    expect(rep.subScores).toHaveLength(4);
    expect(rep.subScores.find((s) => s.id === 'friction')?.invertedMeaning).toBe(true);
    expect(rep.aspects.length).toBeGreaterThan(0);
    expect(rep.hardTruths.length).toBeGreaterThan(0);
    expect(rep.realStrengths.length).toBeGreaterThan(0);
    expect(rep.overallConfidence.score).toBeGreaterThanOrEqual(25);
  });

  it('analyzes Mother & Child (H4/H5), Sibling (H3/H11), and Friend (H11/H7)', () => {
    const mother = computeRelationshipSynastry(MUKESH, SAMPLE_CHILD, 'mother_child');
    expect(mother.meta.primaryHouse).toBe(4);
    expect(mother.meta.secondaryHouse).toBe(5);

    const sibling = computeRelationshipSynastry(MUKESH, SAMPLE_CHILD, 'sibling');
    expect(sibling.meta.primaryHouse).toBe(3);
    expect(sibling.meta.secondaryHouse).toBe(11);
    expect(sibling.meta.isDirectional).toBe(false);

    const friend = computeRelationshipSynastry(MUKESH, SAMPLE_CHILD, 'friend');
    expect(friend.meta.primaryHouse).toBe(11);
    expect(friend.meta.secondaryHouse).toBe(7);
  });

  it('assigns lower confidence to school-dependent Rahu/Ketu 5/9 aspects than classical planet aspects', () => {
    const rep = computeRelationshipSynastry(MUKESH, SAMPLE_CHILD, 'father_child');
    const nodeSpecial = rep.aspects.find((a) => a.isNodeSpecialAspect);
    const classicalTight = rep.aspects.find(
      (a) => !a.isNodeSpecialAspect && (a.strength === 'exact' || a.strength === 'tight')
    );
    if (nodeSpecial && classicalTight) {
      expect(nodeSpecial.confidence.score).toBeLessThan(classicalTight.confidence.score);
    }
  });

  it('handles identical charts cleanly with exact conjunctions across all 9 planets', () => {
    const rep = computeRelationshipSynastry(MUKESH, MUKESH, 'friend');
    const conjs = rep.aspects.filter((a) => a.aspectKind === 'conjunction' && a.fromPlanet === a.toPlanet);
    expect(conjs).toHaveLength(9);
    for (const c of conjs) {
      expect(c.orbDeg).toBe(0);
      expect(c.strength).toBe('exact');
    }
  });
});
