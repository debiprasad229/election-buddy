import { containsInjection } from '../middleware/security.js';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const RETRYABLE_STATUSES = new Set([429, 503]);

const getSecurityModel = () => (process.env.GEMINI_SECURITY_MODEL || 'gemini-3.8-flash').trim();
const getChatModel = () => (process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite').trim();
const getVisionModel = () => (process.env.GEMINI_VISION_MODEL || getChatModel()).trim();

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Calls Gemini generateContent with optional timeout and exponential backoff retry
 * for transient 429/503 spikes.
 */
async function fetchGeminiWithRetry(model, requestBody, apiKey, { maxRetries = 2, timeoutMs = 20000 } = {}) {
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const response = await fetch(`${GEMINI_BASE_URL}/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      if (response.ok) {
        return await response.json();
      }

      let geminiErrorMsg = `Gemini API responded with status ${response.status}`;
      try {
        const errorBody = await response.json();
        if (errorBody?.error?.message) {
          geminiErrorMsg = errorBody.error.message;
        }
      } catch {
        // ignore JSON parse errors
      }

      lastError = new Error(geminiErrorMsg);
      lastError.status = response.status;

      if (RETRYABLE_STATUSES.has(response.status) && attempt < maxRetries) {
        await delay(800 * Math.pow(2, attempt));
        continue;
      }

      throw lastError;
    } catch (err) {
      if (err?.name === 'AbortError') {
        lastError = new Error(`Model ${model} timed out after ${Math.round(timeoutMs / 1000)}s`);
        lastError.status = 504;
        throw lastError;
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  throw lastError;
}

const languageDirectives = {
  'Odia': `
1. The 'recommendations' array MUST be written ENTIRELY in Odia script and grammar.
2. Use the Odia script (e.g., ସିଆରପିଏଫ୍ instead of CRPF, ସିସିଟିଭି instead of CCTV). 
3. Every single word, number, and character in every recommendation string must use the Odia script.
4. Example of pure Odia tone and script: "ସୁରକ୍ଷା ବୃଦ୍ଧି ପାଇଁ ଅତିରିକ୍ତ ପୋଲିସ ବାହିନୀ ନିୟୋଜିତ କରନ୍ତୁ।"
5. Avoid transliteration like "Security brudhi pai..." - this is strictly forbidden. Use the actual script.`,
  'English': `
1. The 'recommendations' array MUST be written ENTIRELY in English.
2. Use standard English script and professional governance terminology.
3. Every single word and number in the recommendations array must be in English.`,
  'Hindi': `
1. The 'recommendations' array MUST be written ENTIRELY in Hindi (Devanagari script).
2. Use professional Hindi terminology for governance and security.`,
  'Telugu': `
1. The 'recommendations' array MUST be written ENTIRELY in Telugu script.`,
  'Tamil': `
1. The 'recommendations' array MUST be written ENTIRELY in Tamil script.`
};

/**
 * Generate Security Analysis using Gemini 3.8 Flash, with automatic fallback
 * to Gemini 3.5 Flash-Lite if the primary model times out (>15s) or returns 429/503.
 */
export async function generateSecurityAnalysis({ prompt, languageName, apiKey }) {
  const targetLang = languageName || 'English';
  const targetDirective = languageDirectives[targetLang] || `
1. The 'recommendations' array MUST be written ENTIRELY in ${targetLang} script and grammar.
2. Use the native script of ${targetLang} for all words and numbers.`;

  const systemPrompt = `You are Matdan Mitra, a specialized Security Intelligence AI for election safety. Your ONLY purpose is to provide risk levels and recommendations for election security based on provided data. 

LANGUAGE DIRECTIVE:
${targetDirective}

JSON FORMAT: Respond in pure JSON format containing exactly two fields: 'riskLevel' (number 1-10) and 'recommendations' (an array of strings).`;

  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    system_instruction: { parts: [{ text: systemPrompt }] },
    generationConfig: {
      response_mime_type: "application/json"
    }
  };

  const primaryModel = getSecurityModel();
  const fallbackModel = getChatModel();

  let data;
  try {
    data = await fetchGeminiWithRetry(primaryModel, requestBody, apiKey, {
      maxRetries: 0,
      timeoutMs: 15000
    });
  } catch (err) {
    const canFallback = fallbackModel && fallbackModel !== primaryModel &&
      (RETRYABLE_STATUSES.has(err.status) || err.status === 504);

    if (!canFallback) {
      throw err;
    }

    console.warn(`[GEMINI] ${primaryModel} failed (${err.status || err.message}); falling back to ${fallbackModel}.`);
    data = await fetchGeminiWithRetry(fallbackModel, requestBody, apiKey, {
      maxRetries: 2,
      timeoutMs: 20000
    });
  }

  const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!resultText) {
    throw new Error('No candidate content returned from Gemini.');
  }
  return JSON.parse(resultText);
}

/**
 * Generate Chat Reply using Gemini 3.5 Flash-Lite
 */
export async function generateChatReply({ messages, apiKey }) {
  const systemMessage = messages.find(m => m.role === 'system');

  // Convert non-system messages to Gemini format, filtering out any "poisoned" messages
  const geminiMessages = messages
    .filter(m => m.role !== 'system' && !containsInjection(m.content))
    .map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

  const requestBody = { contents: geminiMessages };
  if (systemMessage) {
    requestBody.system_instruction = { parts: [{ text: systemMessage.content }] };
  }

  const data = await fetchGeminiWithRetry(getChatModel(), requestBody, apiKey);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('No response generated from Gemini.');
  }
  return text;
}

/**
 * AI Document Verification using Gemini Vision
 */
export async function verifyDocumentWithVision({ fileBuffer, mimeType, apiKey }) {
  const base64Data = fileBuffer.toString('base64');
  const prompt = "You are an official election document verifier. Analyze this image. Is it a valid Indian identity document (like Aadhaar, PAN, or Passport) for voter registration? Respond with a JSON object: { 'is_valid': boolean, 'reason': 'short explanation', 'document_type': 'string' }";

  const data = await fetchGeminiWithRetry(
    getVisionModel(),
    {
      contents: [{
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType,
              data: base64Data
            }
          }
        ]
      }],
      generationConfig: {
        response_mime_type: "application/json"
      }
    },
    apiKey
  );

  const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!resultText) {
    throw new Error('No verification result returned from Gemini.');
  }
  return JSON.parse(resultText);
}
