import { describe, expect, it } from 'vitest';
import {
  formatDashaPair,
  formatPlanetAbbr,
  formatPlanetName,
  formatSignAbbr,
  formatSignName,
} from './naming';

describe('Hindi / English astrological naming helper', () => {
  it('maps planets accurately between English and Hindi names', () => {
    expect(formatPlanetName('Mercury', 'hi')).toBe('Budh');
    expect(formatPlanetName('Saturn', 'hi')).toBe('Shani');
    expect(formatPlanetName('Jupiter', 'hi')).toBe('Guru');
    expect(formatPlanetName('Venus', 'hi')).toBe('Shukra');
    expect(formatPlanetName('Mars', 'hi')).toBe('Mangal');
    expect(formatPlanetName('Moon', 'hi')).toBe('Chandra');
    expect(formatPlanetName('Sun', 'hi')).toBe('Surya');
    expect(formatPlanetName('Mercury', 'en')).toBe('Mercury');
    expect(formatPlanetAbbr('Mercury', 'hi')).toBe('Bu');
    expect(formatPlanetAbbr('Saturn', 'hi')).toBe('Sh');
    expect(formatDashaPair('Saturn', 'Rahu', 'hi')).toBe('Shani–Rahu');
  });

  it('maps zodiac signs accurately by name and index', () => {
    expect(formatSignName('Gemini', 'hi')).toBe('Mithun');
    expect(formatSignName('Aquarius', 'hi')).toBe('Kumbh');
    expect(formatSignName(0, 'hi')).toBe('Mesh');
    expect(formatSignName(10, 'hi')).toBe('Kumbh');
    expect(formatSignName(2, 'en')).toBe('Gemini');
    expect(formatSignAbbr(10, 'hi')).toBe('Kum');
    expect(formatSignAbbr(2, 'hi')).toBe('Mit');
  });
});
