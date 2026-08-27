import { request } from './apiClient.js';

/**
 * Request AI Security & Incident Analysis
 * @param {{prompt: string, languageName?: string, languageCode?: string}} payload
 * @returns {Promise<{riskLevel: number, recommendations: string[]}>}
 */
export async function analyzeSecurity(payload) {
  return request('/api/analyze-security', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}
