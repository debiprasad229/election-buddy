import React, { useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  MapPin,
  Search,
  Navigation,
  LocateFixed,
  Loader2,
  AlertCircle,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import { useElectionStore } from '../../store/useElectionStore';
import { searchLocations, getNearbyBooths, getTileUrlTemplate } from '../../services/boothService';

const DEFAULT_CENTER = { lat: 28.6139, lon: 77.2090, label: 'New Delhi, India' };

const CATEGORY_BADGE_STYLES = {
  School: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  College: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  Library: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  'Govt Office': 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  'Civic Venue': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
};

function createUserLocationIcon() {
  return L.divIcon({
    className: 'custom-user-location-marker',
    html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
      <div style="position:absolute;inset:0;border-radius:9999px;background:rgba(37,99,235,0.22);"></div>
      <div style="width:14px;height:14px;border-radius:9999px;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.55);position:relative;z-index:1;"></div>
    </div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -11]
  });
}

function createDestinationPinIcon() {
  return L.divIcon({
    className: 'custom-destination-pin-marker',
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.35));display:block;">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 10.5 15 23 15 23s15-12.5 15-23C31 7.716 24.284 1 16 1z" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>
      <circle cx="16" cy="15.5" r="5.5" fill="#ffffff"/>
    </svg>`,
    iconSize: [32, 40],
    iconAnchor: [16, 39],
    popupAnchor: [0, -34]
  });
}

function createBoothIcon(number, isSelected) {
  const bg = isSelected ? '#dc2626' : '#1d4ed8';
  const size = isSelected ? 34 : 28;
  return L.divIcon({
    className: 'custom-booth-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:#ffffff;font-weight:700;font-size:${isSelected ? 13 : 11}px;display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.3);transition:all 0.15s ease;">${number}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2]
  });
}

/**
 * PollingStationMap Component
 * Interactive Leaflet map backed by Geoapify (proxied via /api/booths/*).
 */
const PollingStationMap = () => {
  const { t } = useTranslation();
  const { isDarkMode } = useElectionStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [userLocation, setUserLocation] = useState(null);
  const [destination, setDestination] = useState(DEFAULT_CENTER);
  const [booths, setBooths] = useState([]);
  const [selectedBoothId, setSelectedBoothId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocating, setIsLocating] = useState(false);
  const [error, setError] = useState(null);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const markerMapRef = useRef(new Map());
  const shouldOpenPopupRef = useRef(false);
  const loadNearbyRef = useRef(null);

  const loadNearby = useCallback(async (lat, lon, fallbackLabel, { asUserLocation = false, asDestination = false } = {}) => {
    setIsLoading(true);
    setError(null);
    shouldOpenPopupRef.current = false;
    try {
      const data = await getNearbyBooths({ lat, lon, radius: 5000 });
      const resolvedLabel = data.center?.label || fallbackLabel || 'Selected Area';
      const nextPoint = { lat, lon, label: resolvedLabel };
      setCenter(nextPoint);

      if (asUserLocation) {
        setUserLocation(nextPoint);
        setDestination(null);
      } else if (asDestination) {
        setDestination(nextPoint);
      }

      const list = Array.isArray(data.booths) ? data.booths : [];
      setBooths(list);
      setSelectedBoothId(list[0]?.id ?? null);
    } catch (err) {
      setError(err.message || 'Unable to load nearby polling venues.');
      setBooths([]);
      setSelectedBoothId(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNearbyRef.current = loadNearby;
  }, [loadNearby]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lon],
      zoom: 13,
      zoomControl: true
    });

    tileLayerRef.current = L.tileLayer(getTileUrlTemplate(isDarkMode), {
      maxZoom: 19,
      attribution: 'Powered by <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a> | &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      setDestination({ lat, lon: lng, label: 'Selected Location' });
      loadNearbyRef.current?.(lat, lng, 'Selected Location', { asDestination: true });
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Switch map tiles automatically when dark mode changes (keeps Geoapify dark-matter in dark mode)
  useEffect(() => {
    if (!tileLayerRef.current) return;
    tileLayerRef.current.setUrl(getTileUrlTemplate(isDarkMode));
  }, [isDarkMode]);

  // Initial data fetch for default center
  useEffect(() => {
    loadNearby(DEFAULT_CENTER.lat, DEFAULT_CENTER.lon, DEFAULT_CENTER.label, { asDestination: true });
  }, [loadNearby]);

  // Sync map view & markers with userLocation (blue dot), destination (red pin), booths, and selection
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markerMapRef.current.clear();

    // Persistent actual "My Location" blue circular dot
    if (userLocation) {
      const userMarker = L.marker([userLocation.lat, userLocation.lon], {
        icon: createUserLocationIcon(),
        zIndexOffset: 900
      }).bindPopup(
        `<div style="font-size:12px;"><strong>${t('my_location')}</strong><br/>${userLocation.label}</div>`
      );
      layer.addLayer(userMarker);
    }

    // Selected/searched destination red pinpoint marker (distinct from My Location dot)
    if (destination) {
      const destMarker = L.marker([destination.lat, destination.lon], {
        icon: createDestinationPinIcon(),
        zIndexOffset: 950
      }).bindPopup(
        `<div style="font-size:12px;"><strong>${t('area_label')}</strong><br/>${destination.label}</div>`
      );
      layer.addLayer(destMarker);
    }

    const bounds = [[center.lat, center.lon]];
    let selectedMarker = null;

    booths.forEach((booth, idx) => {
      const isSelected = booth.id === selectedBoothId;
      const marker = L.marker([booth.lat, booth.lon], {
        icon: createBoothIcon(idx + 1, isSelected),
        zIndexOffset: isSelected ? 1000 : 0
      });

      const distanceLine = booth.distanceText
        ? `<div style="color:${isDarkMode ? '#60a5fa' : '#2563eb'};font-weight:600;margin-top:4px;">${booth.distanceText}</div>`
        : '';
      marker.bindPopup(
        `<div style="font-size:12px;max-width:220px;">
          <div style="font-weight:700;margin-bottom:2px;">${booth.name}</div>
          <div style="opacity:0.85;">${booth.address}</div>
          <div style="margin-top:4px;font-size:11px;opacity:0.75;">${booth.category}</div>
          ${distanceLine}
        </div>`
      );

      marker.on('click', () => {
        shouldOpenPopupRef.current = true;
        setSelectedBoothId(booth.id);
      });

      layer.addLayer(marker);
      markerMapRef.current.set(booth.id, marker);
      bounds.push([booth.lat, booth.lon]);

      if (isSelected) {
        selectedMarker = marker;
      }
    });

    if (shouldOpenPopupRef.current && selectedMarker) {
      shouldOpenPopupRef.current = false;
      const pos = selectedMarker.getLatLng();
      map.panTo(pos, { animate: true });
      selectedMarker.openPopup();
    } else if (booths.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    } else {
      map.setView([center.lat, center.lon], 13);
    }
  }, [center, userLocation, destination, booths, selectedBoothId, isDarkMode, t]);

  const handleSelectBooth = (booth) => {
    shouldOpenPopupRef.current = true;
    if (booth.id === selectedBoothId) {
      const marker = markerMapRef.current.get(booth.id);
      if (marker && mapRef.current) {
        mapRef.current.panTo(marker.getLatLng(), { animate: true });
        marker.openPopup();
      }
      shouldOpenPopupRef.current = false;
      return;
    }
    setSelectedBoothId(booth.id);
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setError('Please enter at least 2 characters (city, area, or PIN code).');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await searchLocations(trimmed);
      const top = data.results?.[0];
      if (!top) {
        setError(`No locations found in India matching "${trimmed}".`);
        setIsLoading(false);
        return;
      }
      await loadNearby(top.lat, top.lon, top.label, { asDestination: true });
    } catch (err) {
      setError(err.message || 'Location search failed. Please try again.');
      setIsLoading(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await loadNearby(pos.coords.latitude, pos.coords.longitude, 'Your Current Location', { asUserLocation: true });
        } finally {
          setIsLocating(false);
        }
      },
      (geoErr) => {
        setIsLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setError('Location permission denied. Please search for your city or PIN code instead.');
        } else {
          setError('Could not determine your current location. Please search manually.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const selectedBooth = booths.find((b) => b.id === selectedBoothId) || null;
  const directionsUrl = selectedBooth
    ? `https://www.google.com/maps/dir/?api=1&destination=${selectedBooth.lat},${selectedBooth.lon}`
    : null;

  return (
    <div className="space-y-6 pb-20">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-6 h-6 text-governance-600 dark:text-governance-400" />
              {t('find_booth_title')}
            </h3>
            <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
              {t('find_booth_subtitle')}
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2 flex-1 max-w-xl">
            <div className="relative group flex-1">
              <label htmlFor="booth-search-input" className="sr-only">
                {t('search_booth_placeholder')}
              </label>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-governance-500 transition-colors" />
              <input
                id="booth-search-input"
                name="boothSearch"
                type="text"
                placeholder={t('search_booth_placeholder')}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:ring-2 focus:ring-governance-500/20 focus:border-governance-500 outline-none transition-all text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2.5 bg-governance-600 hover:bg-governance-700 disabled:opacity-60 text-white rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 shrink-0"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              {t('search_btn')}
            </button>

            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={isLocating || isLoading}
              className="px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-60 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-1.5 shrink-0"
              title={t('my_location')}
            >
              {isLocating ? <Loader2 className="w-4 h-4 animate-spin" /> : <LocateFixed className="w-4 h-4" />}
              <span className="sm:hidden lg:inline">{t('my_location')}</span>
            </button>
          </form>
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl flex items-start justify-between gap-3 text-rose-700 dark:text-rose-300 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => loadNearby(center.lat, center.lon, center.label)}
              className="inline-flex items-center gap-1 text-xs font-semibold hover:underline shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t('retry')}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 h-[440px] relative">
            <div ref={mapContainerRef} className="w-full h-full z-0" />

            {isLoading && (
              <div className="absolute inset-0 bg-slate-900/15 backdrop-blur-[1px] flex items-center justify-center z-10 pointer-events-none">
                <div className="bg-white/95 dark:bg-slate-900/95 px-4 py-2.5 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                  <Loader2 className="w-4 h-4 animate-spin text-governance-600" />
                  {t('loading_stations')}
                </div>
              </div>
            )}

            <div className="absolute top-3 right-3 z-10 max-w-[260px] bg-white/95 dark:bg-slate-900/95 px-3 py-1.5 rounded-lg shadow border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 truncate">
              <span className="font-semibold">{t('area_label')}:</span> {center.label}
            </div>
          </div>

          <div className="flex flex-col h-[440px]">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm uppercase tracking-wider">
                {t('nearby_venues')} ({booths.length})
              </h4>
              <span className="text-[11px] text-slate-400">{t('within_5km')}</span>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 animate-pulse space-y-2"
                  >
                    <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
                    <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-full" />
                    <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/3" />
                  </div>
                ))
              ) : booths.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-sm">
                  {t('no_venues_found')}
                </div>
              ) : (
                booths.map((booth, idx) => {
                  const isSelected = booth.id === selectedBoothId;
                  const badgeStyle = CATEGORY_BADGE_STYLES[booth.category] || CATEGORY_BADGE_STYLES['Civic Venue'];
                  return (
                    <motion.button
                      key={booth.id}
                      type="button"
                      whileHover={{ x: 3 }}
                      onClick={() => handleSelectBooth(booth)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'border-governance-500 bg-governance-50/70 dark:bg-governance-900/30 shadow-sm'
                          : 'border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-governance-200 dark:hover:border-governance-800'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-rose-600 text-white'
                            : 'bg-governance-600 text-white'
                        }`}>
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-900 dark:text-white text-sm leading-snug line-clamp-1">
                            {booth.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                            {booth.address}
                          </p>
                          <div className="flex items-center justify-between mt-2.5 gap-2">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${badgeStyle}`}>
                              {booth.category}
                            </span>
                            {booth.distanceText && (
                              <span className="text-xs font-semibold text-governance-600 dark:text-governance-400 shrink-0">
                                {booth.distanceText}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.button>
                  );
                })
              )}
            </div>

            <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              {directionsUrl ? (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 bg-governance-600 hover:bg-governance-700 text-white rounded-xl text-sm font-bold shadow-sm transition-all flex items-center justify-center gap-2"
                >
                  <Navigation className="w-4 h-4" />
                  {t('get_directions')}
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-400 rounded-xl text-sm font-bold cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Navigation className="w-4 h-4" />
                  {t('get_directions')}
                </button>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center leading-relaxed">
                {t('eci_disclaimer_prefix')}{' '}
                <a
                  href="https://electoralsearch.eci.gov.in/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-governance-600 dark:text-governance-400 font-semibold hover:underline inline-flex items-center gap-0.5"
                >
                  electoralsearch.eci.gov.in
                  <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PollingStationMap;
