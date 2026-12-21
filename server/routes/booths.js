import { Router } from 'express';
import { BoothSearchSchema, BoothNearbySchema, TileParamsSchema } from '../middleware/security.js';
import { geocodeAddress, reverseGeocode, findNearbyVenues, fetchMapTile } from '../services/geoapifyService.js';

const getGeoapifyKey = () => (process.env.GEOAPIFY_API_KEY || '').trim().replace(/^["']|["']$/g, '');

export const boothRoutes = Router();

boothRoutes.get('/search', async (req, res) => {
  try {
    const validation = BoothSearchSchema.safeParse(req.query);
    if (!validation.success) {
      return res.status(400).json({ error: 'Please provide a valid search query (2-120 characters).' });
    }

    const apiKey = getGeoapifyKey();
    if (!apiKey) {
      return res.status(500).json({ error: 'GEOAPIFY_API_KEY is missing from environment variables.' });
    }

    const results = await geocodeAddress(validation.data.q, apiKey);
    res.json({ results });
  } catch (error) {
    console.error('Booth Search Error:', error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    res.status(status).json({ error: error.message });
  }
});

boothRoutes.get('/nearby', async (req, res) => {
  try {
    const validation = BoothNearbySchema.safeParse(req.query);
    if (!validation.success) {
      return res.status(400).json({ error: 'Invalid coordinates or radius parameter.' });
    }

    const apiKey = getGeoapifyKey();
    if (!apiKey) {
      return res.status(500).json({ error: 'GEOAPIFY_API_KEY is missing from environment variables.' });
    }

    const { lat, lon, radius } = validation.data;
    const [booths, locationLabel] = await Promise.all([
      findNearbyVenues({ lat, lon, radiusMeters: radius, limit: 10, apiKey }),
      reverseGeocode(lat, lon, apiKey)
    ]);

    res.json({
      center: { lat, lon, label: locationLabel },
      radius,
      booths
    });
  } catch (error) {
    console.error('Booth Nearby Error:', error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    res.status(status).json({ error: error.message });
  }
});

export const boothTileRoutes = Router();

boothTileRoutes.get('/:style/:z/:x/:y.png', async (req, res) => {
  try {
    const validation = TileParamsSchema.safeParse(req.params);
    if (!validation.success) {
      return res.status(400).json({ error: 'Invalid tile parameters.' });
    }

    const apiKey = getGeoapifyKey();
    if (!apiKey) {
      return res.status(500).json({ error: 'GEOAPIFY_API_KEY is missing from environment variables.' });
    }

    const { buffer, contentType } = await fetchMapTile({
      ...validation.data,
      apiKey
    });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (error) {
    console.error('Booth Tile Proxy Error:', error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 502;
    res.status(status).json({ error: error.message });
  }
});
