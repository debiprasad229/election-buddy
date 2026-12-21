import { Router } from 'express';
import { SecuritySchema, containsInjection } from '../middleware/security.js';
import { generateSecurityAnalysis } from '../services/geminiService.js';

const router = Router();

router.post('/analyze-security', async (req, res) => {
  try {
    const validation = SecuritySchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: 'Invalid input format or payload too large.', details: validation.error.format() });
    }

    const { prompt, languageName } = validation.data;
    const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');

    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is missing from environment variables.' });
    }

    if (containsInjection(prompt)) {
      console.warn(`[SECURITY] Blocked a potential prompt injection in /api/analyze-security`);
      return res.status(400).json({ error: 'Your request contains prohibited terms or patterns.' });
    }

    const result = await generateSecurityAnalysis({ prompt, languageName, apiKey });
    res.json(result);
  } catch (error) {
    console.error('Security Analysis Error:', error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    res.status(status).json({ error: error.message });
  }
});

export default router;
