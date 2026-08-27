import { request } from './apiClient.js';

/**
 * Send chat messages to the backend AI endpoint
 * @param {Array<{role: string, content: string}>} messages
 * @returns {Promise<{reply: string}>}
 */
export async function sendChatMessage(messages) {
  return request('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ messages })
  });
}
