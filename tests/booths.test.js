import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoothSearchSchema, BoothNearbySchema, TileParamsSchema } from '../server/middleware/security.js';
import { formatDistance, mapVenueCategory, normalizeVenue, fetchMapTile } from '../server/services/geoapifyService.js';

test('BoothSearchSchema validates search queries', () => {
  assert.equal(BoothSearchSchema.safeParse({ q: 'Puri' }).success, true);
  assert.equal(BoothSearchSchema.safeParse({ q: '  560001  ' }).data.q, '560001');
  assert.equal(BoothSearchSchema.safeParse({ q: 'a' }).success, false);
  assert.equal(BoothSearchSchema.safeParse({ q: '' }).success, false);
});

test('BoothNearbySchema coerces valid coordinates and rejects invalid ones', () => {
  const valid = BoothNearbySchema.safeParse({ lat: '28.6139', lon: '77.2090' });
  assert.equal(valid.success, true);
  assert.equal(valid.data.lat, 28.6139);
  assert.equal(valid.data.radius, 5000);

  assert.equal(BoothNearbySchema.safeParse({ lat: '99', lon: '77.2' }).success, false);
  assert.equal(BoothNearbySchema.safeParse({ lat: '28.6', lon: '181' }).success, false);
  assert.equal(BoothNearbySchema.safeParse({ lat: 'abc', lon: '77.2' }).success, false);
});

test('TileParamsSchema enforces allowed styles and integer coords', () => {
  assert.equal(TileParamsSchema.safeParse({ style: 'osm-bright', z: '12', x: '2925', y: '1703' }).success, true);
  assert.equal(TileParamsSchema.safeParse({ style: 'dark-matter', z: '12', x: '2925', y: '1703' }).success, true);
  assert.equal(TileParamsSchema.safeParse({ style: 'unknown-style', z: '12', x: '0', y: '0' }).success, false);
  assert.equal(TileParamsSchema.safeParse({ style: 'osm-bright', z: '25', x: '0', y: '0' }).success, false);
});

test('formatDistance formats meters and kilometers cleanly', () => {
  assert.equal(formatDistance(0), '0 m');
  assert.equal(formatDistance(420.4), '420 m');
  assert.equal(formatDistance(1000), '1.0 km');
  assert.equal(formatDistance(2450), '2.5 km');
  assert.equal(formatDistance(null), null);
});

test('mapVenueCategory maps Geoapify categories accurately', () => {
  assert.equal(mapVenueCategory(['education', 'education.school']), 'School');
  assert.equal(mapVenueCategory(['education.college']), 'College');
  assert.equal(mapVenueCategory(['education.library']), 'Library');
  assert.equal(mapVenueCategory(['office.government']), 'Govt Office');
  assert.equal(mapVenueCategory(['commercial']), 'Civic Venue');
});

test('normalizeVenue handles fallback fields cleanly', () => {
  const venue = normalizeVenue({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [85.8312, 19.8135] },
    properties: {
      place_id: 'abc123',
      address_line1: 'Govt High School',
      formatted: 'Govt High School, Puri, Odisha',
      distance: 840,
      categories: ['education.school']
    }
  });

  assert.equal(venue.id, 'abc123');
  assert.equal(venue.name, 'Govt High School');
  assert.equal(venue.address, 'Govt High School, Puri, Odisha');
  assert.equal(venue.lat, 19.8135);
  assert.equal(venue.lon, 85.8312);
  assert.equal(venue.distanceText, '840 m');
  assert.equal(venue.category, 'School');
});

test('fetchMapTile rejects disallowed tile styles', async () => {
  await assert.rejects(
    () => fetchMapTile({ style: 'hacked', z: 1, x: 1, y: 1, apiKey: 'test-key' }),
    (err) => err.status === 400
  );
});
