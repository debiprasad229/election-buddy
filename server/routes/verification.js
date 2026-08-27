import { Router } from 'express';
import multer from 'multer';
import { verifyDocumentWithVision } from '../services/geminiService.js';

const router = Router();

const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

router.post('/verify-document', upload.single('document'), async (req, res) => {
  try {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '');
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is missing from environment variables.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No document uploaded' });
    }

    const result = await verifyDocumentWithVision({
      fileBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      apiKey
    });

    res.json(result);
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ error: 'Verification failed' });
  }
});

export default router;
