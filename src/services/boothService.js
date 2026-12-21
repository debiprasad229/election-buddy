import { API_BASE_URL } from '../config.js';
import { request } from './apiClient.js';

/**
 * Geocode an Indian address, area, city, or PIN code via backend Geoapify proxy.
 */
export async function searchLocations(query) {
  const params = new URLSearchParams({ q: query });
  return request(`/api/booths/search?${params.toString()}`);
}

/**
 * Fetch nearby civic venues commonly used as polling stations around lat/lon.
 */
export async function getNearbyBooths({ lat, lon, radius = 5000 }) {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    radius: String(radius)
  });
  return request(`/api/booths/nearby?${params.toString()}`);
}

/**
 * Returns the backend-proxied Geoapify raster tile URL template for Leaflet.
 */
export function getTileUrlTemplate(isDarkMode = false) {
  const style = isDarkMode ? 'dark-matter' : 'osm-bright';
  return `${API_BASE_URL}/api/booths/tile/${style}/{z}/{x}/{y}.png`;
}
