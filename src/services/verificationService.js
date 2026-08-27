import { request } from './apiClient.js';

/**
 * Verify identity document using backend Gemini Vision endpoint
 * @param {File|Blob} file
 * @returns {Promise<{is_valid: boolean, reason: string, document_type: string}>}
 */
export async function verifyDocument(file) {
  const formData = new FormData();
  formData.append('document', file);

  return request('/api/verify-document', {
    method: 'POST',
    body: formData
  });
}
