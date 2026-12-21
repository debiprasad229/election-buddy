import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';

import { aiLimiter, apiLimiter, tileLimiter } from './middleware/security.js';
import securityRoutes from './routes/security.js';
import chatRoutes from './routes/chat.js';
import verificationRoutes from './routes/verification.js';
import { boothRoutes, boothTileRoutes } from './routes/booths.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const port = process.env.PORT || 3002;

// Trust proxy headers (required for Render / Cloud Run so rate limiter uses real client IP)
app.set('trust proxy', 1);

// --- SECURITY: BASE HARDENING ---
app.use(helmet({
  contentSecurityPolicy: false, // Disable CSP to allow serving React Vite bundles & inline scripts/styles seamlessly
  crossOriginEmbedderPolicy: false
}));

// --- SECURITY: CORS RESTRICTION ---
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:3002',
  'http://localhost:8080',
  /https?:\/\/.*\.onrender\.com$/,
  /https?:\/\/.*\.run\.app$/,
  /https?:\/\/.*\.vercel\.app$/,
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);

    const isAllowed = allowedOrigins.some(allowed => {
      if (allowed instanceof RegExp) return allowed.test(origin);
      return allowed === origin;
    });

    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS policy'));
    }
  }
}));

app.use(express.json({ limit: '10mb' }));

// Mount high-throughput map tile proxy BEFORE general apiLimiter
app.use('/api/booths/tile', tileLimiter, boothTileRoutes);

// Apply dedicated 15 RPM limiter to Gemini-backed endpoints
app.use('/api/analyze-security', aiLimiter);
app.use('/api/chat', aiLimiter);
app.use('/api/verify-document', aiLimiter);

// Apply general rate limiting to remaining API endpoints (e.g. Geoapify search/nearby)
app.use('/api/', apiLimiter);

// Mount Modular API Routes
app.use('/api', securityRoutes);
app.use('/api', chatRoutes);
app.use('/api', verificationRoutes);
app.use('/api/booths', boothRoutes);

// --- STATIC FRONTEND SERVING (PRODUCTION) ---
const distPath = path.join(rootDir, 'dist');
app.use(express.static(distPath));

// Single Page Application (SPA) fallback
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return res.sendFile(path.join(distPath, 'index.html'), (err) => {
      if (err) next();
    });
  }
  next();
});

export const server = app.listen(port, () => {
  console.log(`Security Proxy Server running on port ${port}`);
});

export default app;
