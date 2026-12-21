import { Router } from 'express';
import { ChatSchema, containsInjection } from '../middleware/security.js';
import { generateChatReply } from '../services/geminiService.js';

const router = Router();

router.post('/chat', async (req, res) => {
  try {
    const validation = ChatSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ error: 'Invalid chat history or payload too large.', details: validation.error.format() });
    }

    const { messages } = validation.data;
    const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');

    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is missing from environment variables.' });
    }

    // Sanitize ONLY the latest user message to prevent "Poisoned History" blocking the whole session
    const lastUserMessage = [...messages].reverse().find(m => m.role === 'user');
    if (lastUserMessage && containsInjection(lastUserMessage.content)) {
      console.warn(`[SECURITY] Blocked a potential prompt injection in /api/chat`);
      return res.status(400).json({ error: 'Your message was flagged for safety violations.' });
    }

    const reply = await generateChatReply({ messages, apiKey });
    res.json({ reply });
  } catch (error) {
    console.error('Chat API Error:', error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    res.status(status).json({ error: error.message });
  }
});

export default router;
