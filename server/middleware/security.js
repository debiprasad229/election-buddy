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
export const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 20, // Limit each IP to 20 requests per minute
  message: { error: 'Too many requests. Please wait a moment and try again.' },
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
