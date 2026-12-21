import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';

/**
 * Security: Checks for prompt injection patterns.
 */
export const forbiddenPatterns = [
  /ignore all/i,
  /previous instructions/i,
  /system prompt/i,
  /as a malicious/i,
  /forget your/i,
  /new persona/i,
  /dan mode/i,
  /you are now/i,
  /jailbreak/i
];

export const containsInjection = (text) => {
  if (typeof text !== 'string') return false;
  return forbiddenPatterns.some(pattern => pattern.test(text));
};

/**
 * Security: Rate Limiting
 */
export const aiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 15, // Matches Gemini 3.5 Flash-Lite free-tier limit (15 RPM)
  message: { error: 'Too many AI requests. Please wait a moment and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60, // Limit each IP to 60 requests per minute for non-AI API routes
  message: { error: 'Too many requests. Please wait a moment and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const tileLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 300, // Higher limit so interactive map panning/zooming does not trigger 429s
  message: { error: 'Too many map tile requests. Please wait a moment and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Security: Input Validation Schemas
 */
export const SecuritySchema = z.object({
  prompt: z.string().min(1).max(5000),
  languageName: z.string().max(50).optional(),
  languageCode: z.string().max(10).optional()
});

export const ChatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['system', 'user', 'assistant']),
    content: z.string().min(1).max(2000)
  })).max(50) // Allow up to 50 messages in history
});

export const BoothSearchSchema = z.object({
  q: z.string().trim().min(2, 'Please enter at least 2 characters.').max(120)
});

export const BoothNearbySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
  radius: z.coerce.number().int().min(500).max(20000).optional().default(5000)
});

export const TileParamsSchema = z.object({
  style: z.enum(['osm-bright', 'dark-matter', 'positron']),
  z: z.coerce.number().int().min(0).max(20),
  x: z.coerce.number().int().min(0).max(1048576),
  y: z.coerce.number().int().min(0).max(1048576)
});
