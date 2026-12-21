const GEOAPIFY_API_BASE = 'https://api.geoapify.com';
const GEOAPIFY_MAPS_BASE = 'https://maps.geoapify.com';

export const ALLOWED_TILE_STYLES = new Set(['osm-bright', 'dark-matter', 'positron']);

export const POLLING_VENUE_CATEGORIES = [
  'education.school',
  'education.college',
  'education.university',
  'education.library',
  'office.government'
].join(',');

/**
 * Formats a distance in meters into a human-readable string (e.g. "850 m", "1.4 km").
 */
export function formatDistance(meters) {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
    return null;
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Maps Geoapify category tags to a clean display label.
 */
export function mapVenueCategory(categories = []) {
  const list = Array.isArray(categories) ? categories : [];
  if (list.some((c) => c.startsWith('education.school'))) return 'School';
  if (list.some((c) => c.startsWith('education.college') || c.startsWith('education.university'))) return 'College';
  if (list.some((c) => c.startsWith('education.library') || c.startsWith('entertainment.culture.library'))) return 'Library';
  if (list.some((c) => c.startsWith('office.government'))) return 'Govt Office';
  return 'Civic Venue';
}

/**
 * Normalizes a Geoapify Places GeoJSON feature into a frontend-ready booth venue object.
 */
export function normalizeVenue(feature, index = 0) {
  const props = feature?.properties || {};
  const coords = feature?.geometry?.coordinates || [];
  const lon = typeof props.lon === 'number' ? props.lon : coords[0];
  const lat = typeof props.lat === 'number' ? props.lat : coords[1];
  const distanceMeters = typeof props.distance === 'number' ? props.distance : null;
  const categories = Array.isArray(props.categories) ? props.categories : [];
  const category = mapVenueCategory(categories);

  return {
    id: props.place_id || `${lat}-${lon}-${index}`,
    name: props.name || props.address_line1 || `${category} Venue`,
    address: props.formatted || props.address_line2 || 'Address unavailable',
    lat,
    lon,
    distanceMeters,
    distanceText: formatDistance(distanceMeters),
    category,
    categories
  };
}

/**
 * Geocodes an Indian address, city, area, or PIN code using Geoapify Geocoding API.
 */
export async function geocodeAddress(query, apiKey) {
  const params = new URLSearchParams({
    text: query,
    filter: 'countrycode:in',
    limit: '5',
    apiKey
  });

  const response = await fetch(`${GEOAPIFY_API_BASE}/v1/geocode/search?${params.toString()}`);
  if (!response.ok) {
    let detail = `Geoapify geocoding failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (body?.message) detail = `${detail}: ${body.message}`;
    } catch {
      // ignore
    }
    const err = new Error(detail);
    err.status = 502;
    throw err;
  }

  const data = await response.json();
  const features = Array.isArray(data.features) ? data.features : [];

  return features.map((f, idx) => {
    const props = f.properties || {};
    const coords = f.geometry?.coordinates || [];
    return {
      id: props.place_id || `loc-${idx}`,
      label: props.formatted || props.address_line1 || query,
      city: props.city || props.county || props.state || '',
      state: props.state || '',
      lat: typeof props.lat === 'number' ? props.lat : coords[1],
      lon: typeof props.lon === 'number' ? props.lon : coords[0]
    };
  }).filter((item) => typeof item.lat === 'number' && typeof item.lon === 'number');
}

/**
 * Reverse-geocodes coordinates to a readable area label.
 */
export async function reverseGeocode(lat, lon, apiKey) {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    limit: '1',
    apiKey
  });

  const response = await fetch(`${GEOAPIFY_API_BASE}/v1/geocode/reverse?${params.toString()}`);
  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  const props = data.features?.[0]?.properties;
  return props?.formatted || props?.address_line2 || props?.city || null;
}

/**
 * Finds nearby civic venues commonly used as polling stations via Geoapify Places API.
 */
export async function findNearbyVenues({ lat, lon, radiusMeters = 5000, limit = 10, apiKey }) {
  const params = new URLSearchParams({
    categories: POLLING_VENUE_CATEGORIES,
    filter: `circle:${lon},${lat},${radiusMeters}`,
    bias: `proximity:${lon},${lat}`,
    limit: String(limit),
    apiKey
  });

  const response = await fetch(`${GEOAPIFY_API_BASE}/v2/places?${params.toString()}`);
  if (!response.ok) {
    let detail = `Geoapify places lookup failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (body?.message) detail = `${detail}: ${body.message}`;
    } catch {
      // ignore
    }
    const err = new Error(detail);
    err.status = 502;
    throw err;
  }

  const data = await response.json();
  const features = Array.isArray(data.features) ? data.features : [];
  return features
    .map((f, idx) => normalizeVenue(f, idx))
    .filter((v) => typeof v.lat === 'number' && typeof v.lon === 'number');
}

/**
 * Proxies a Geoapify raster map tile PNG after validating the requested style.
 */
export async function fetchMapTile({ style, z, x, y, apiKey }) {
  if (!ALLOWED_TILE_STYLES.has(style)) {
    const err = new Error('Invalid map tile style.');
    err.status = 400;
    throw err;
  }

  const url = `${GEOAPIFY_MAPS_BASE}/v1/tile/${style}/${z}/${x}/${y}.png?apiKey=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url);
  if (!response.ok) {
    const err = new Error(`Geoapify tile fetch failed with status ${response.status}`);
    err.status = 502;
    throw err;
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: response.headers.get('content-type') || 'image/png'
  };
}
