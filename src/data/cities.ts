import type { CityResult } from '../astro/types';

/**
 * Curated offline list of major Indian & world cities with exact coordinates
 * and IANA timezones. Used for instant suggestions and offline fallback.
 */
export const POPULAR_CITIES: readonly CityResult[] = [
  { name: 'New Delhi', admin1: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata', label: 'New Delhi, Delhi, India' },
  { name: 'Mumbai', admin1: 'Maharashtra', country: 'India', latitude: 19.076, longitude: 72.8777, timezone: 'Asia/Kolkata', label: 'Mumbai, Maharashtra, India' },
  { name: 'Bengaluru', admin1: 'Karnataka', country: 'India', latitude: 12.9716, longitude: 77.5946, timezone: 'Asia/Kolkata', label: 'Bengaluru, Karnataka, India' },
  { name: 'Chennai', admin1: 'Tamil Nadu', country: 'India', latitude: 13.0827, longitude: 80.2707, timezone: 'Asia/Kolkata', label: 'Chennai, Tamil Nadu, India' },
  { name: 'Kolkata', admin1: 'West Bengal', country: 'India', latitude: 22.5726, longitude: 88.3639, timezone: 'Asia/Kolkata', label: 'Kolkata, West Bengal, India' },
  { name: 'Hyderabad', admin1: 'Telangana', country: 'India', latitude: 17.385, longitude: 78.4867, timezone: 'Asia/Kolkata', label: 'Hyderabad, Telangana, India' },
  { name: 'Pune', admin1: 'Maharashtra', country: 'India', latitude: 18.5204, longitude: 73.8567, timezone: 'Asia/Kolkata', label: 'Pune, Maharashtra, India' },
  { name: 'Ahmedabad', admin1: 'Gujarat', country: 'India', latitude: 23.0225, longitude: 72.5714, timezone: 'Asia/Kolkata', label: 'Ahmedabad, Gujarat, India' },
  { name: 'Jaipur', admin1: 'Rajasthan', country: 'India', latitude: 26.9124, longitude: 75.7873, timezone: 'Asia/Kolkata', label: 'Jaipur, Rajasthan, India' },
  { name: 'Varanasi', admin1: 'Uttar Pradesh', country: 'India', latitude: 25.3176, longitude: 82.9739, timezone: 'Asia/Kolkata', label: 'Varanasi, Uttar Pradesh, India' },
  { name: 'Lucknow', admin1: 'Uttar Pradesh', country: 'India', latitude: 26.8467, longitude: 80.9462, timezone: 'Asia/Kolkata', label: 'Lucknow, Uttar Pradesh, India' },
  { name: 'Ujjain', admin1: 'Madhya Pradesh', country: 'India', latitude: 23.1765, longitude: 75.7885, timezone: 'Asia/Kolkata', label: 'Ujjain, Madhya Pradesh, India' },
  { name: 'Kochi', admin1: 'Kerala', country: 'India', latitude: 9.9312, longitude: 76.2673, timezone: 'Asia/Kolkata', label: 'Kochi, Kerala, India' },
  { name: 'Chandigarh', admin1: 'Chandigarh', country: 'India', latitude: 30.7333, longitude: 76.7794, timezone: 'Asia/Kolkata', label: 'Chandigarh, India' },
  { name: 'Nagpur', admin1: 'Maharashtra', country: 'India', latitude: 21.1458, longitude: 79.0882, timezone: 'Asia/Kolkata', label: 'Nagpur, Maharashtra, India' },
  { name: 'Indore', admin1: 'Madhya Pradesh', country: 'India', latitude: 22.7196, longitude: 75.8577, timezone: 'Asia/Kolkata', label: 'Indore, Madhya Pradesh, India' },
  { name: 'Surat', admin1: 'Gujarat', country: 'India', latitude: 21.1702, longitude: 72.8311, timezone: 'Asia/Kolkata', label: 'Surat, Gujarat, India' },
  { name: 'Patna', admin1: 'Bihar', country: 'India', latitude: 25.5941, longitude: 85.1376, timezone: 'Asia/Kolkata', label: 'Patna, Bihar, India' },
  { name: 'Kathmandu', admin1: 'Bagmati', country: 'Nepal', latitude: 27.7172, longitude: 85.324, timezone: 'Asia/Kathmandu', label: 'Kathmandu, Bagmati, Nepal' },
  { name: 'Colombo', admin1: 'Western', country: 'Sri Lanka', latitude: 6.9271, longitude: 79.8612, timezone: 'Asia/Colombo', label: 'Colombo, Sri Lanka' },
  { name: 'Dubai', admin1: 'Dubai', country: 'United Arab Emirates', latitude: 25.2048, longitude: 55.2708, timezone: 'Asia/Dubai', label: 'Dubai, United Arab Emirates' },
  { name: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, timezone: 'Asia/Singapore', label: 'Singapore' },
  { name: 'London', admin1: 'England', country: 'United Kingdom', latitude: 51.5074, longitude: -0.1278, timezone: 'Europe/London', label: 'London, England, United Kingdom' },
  { name: 'New York', admin1: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York', label: 'New York, New York, United States' },
  { name: 'San Francisco', admin1: 'California', country: 'United States', latitude: 37.7749, longitude: -122.4194, timezone: 'America/Los_Angeles', label: 'San Francisco, California, United States' },
  { name: 'Toronto', admin1: 'Ontario', country: 'Canada', latitude: 43.6532, longitude: -79.3832, timezone: 'America/Toronto', label: 'Toronto, Ontario, Canada' },
  { name: 'Sydney', admin1: 'New South Wales', country: 'Australia', latitude: -33.8688, longitude: 151.2093, timezone: 'Australia/Sydney', label: 'Sydney, New South Wales, Australia' },
  { name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo', label: 'Tokyo, Japan' },
];

interface OpenMeteoGeocodingResponse {
  results?: Array<{
    name: string;
    admin1?: string;
    country?: string;
    latitude: number;
    longitude: number;
    timezone?: string;
  }>;
}

export function filterOfflineCities(query: string, limit = 8): CityResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return POPULAR_CITIES.slice(0, limit);
  return POPULAR_CITIES.filter((c) => c.label.toLowerCase().includes(q)).slice(0, limit);
}

/**
 * Searches worldwide places via the Open-Meteo Geocoding API (no API key, CORS-enabled,
 * returns exact latitude, longitude, and IANA timezone). Falls back cleanly to the offline
 * list if the network is unavailable.
 */
export async function searchCities(
  query: string,
  signal?: AbortSignal
): Promise<{ results: CityResult[]; source: 'online' | 'offline' }> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { results: filterOfflineCities(trimmed, 8), source: 'offline' };
  }

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmed
    )}&count=8&language=en&format=json`;
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`Geocoding error: ${response.status}`);
    }
    const data = (await response.json()) as OpenMeteoGeocodingResponse;
    if (!data.results || data.results.length === 0) {
      const fallback = filterOfflineCities(trimmed, 6);
      return { results: fallback, source: 'offline' };
    }
    const results: CityResult[] = data.results
      .filter((r) => Boolean(r.timezone))
      .map((r) => {
        const parts = [r.name, r.admin1, r.country].filter(Boolean);
        return {
          name: r.name,
          admin1: r.admin1,
          country: r.country ?? '',
          latitude: Number(r.latitude.toFixed(4)),
          longitude: Number(r.longitude.toFixed(4)),
          timezone: r.timezone!,
          label: parts.join(', '),
        };
      });
    return { results, source: 'online' };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return { results: filterOfflineCities(trimmed, 8), source: 'offline' };
  }
}
