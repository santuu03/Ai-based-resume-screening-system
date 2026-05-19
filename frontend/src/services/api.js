/**
 * services/api.js
 * ────────────────
 * Axios client for the Flask backend (ATS v2).
 * All methods return the unwrapped data object or throw a readable Error.
 */

import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 90_000, // 90s — batch NLP analysis can take time
});

// ── Interceptor: unwrap data or surface a readable error ─────
client.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const msg =
      err.response?.data?.error   ||
      err.response?.data?.message ||
      err.message                 ||
      'An unexpected error occurred.';
    return Promise.reject(new Error(msg));
  }
);

// ══════════════════════════════════════════════════════════════
// Resume Upload & Analysis
// ══════════════════════════════════════════════════════════════

/**
 * Upload a single resume file.
 * @param {File}   file
 * @param {string} candidateName  optional
 */
export const uploadResume = async (file, candidateName = '') => {
  const form = new FormData();
  form.append('file', file);
  if (candidateName) form.append('candidate_name', candidateName);
  return client.post('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

/**
 * Run ATS analysis on a previously uploaded resume.
 * @param {{ resume_id, job_description, job_title? }} payload
 */
export const analyzeResume = async (payload) => {
  return client.post('/analyze', payload);
};

/**
 * Analyse using raw text (no prior upload step — useful for testing).
 */
export const analyzeRawText = async (resumeText, jobDescription, jobTitle = '') => {
  return client.post('/analyze', {
    resume_text:     resumeText,
    job_description: jobDescription,
    job_title:       jobTitle,
  });
};

// ══════════════════════════════════════════════════════════════
// Results / Candidate Management
// ══════════════════════════════════════════════════════════════

/**
 * Fetch all candidate results ranked by ATS score (descending).
 */
export const getResults = async () => client.get('/results');

/**
 * Fetch full detail for a single analysis.
 * @param {string} analysisId
 */
export const getResultById = async (analysisId) => client.get(`/results/${analysisId}`);

/**
 * Delete an analysis record by ID.
 * @param {string} analysisId
 */
export const deleteCandidate = async (analysisId) =>
  client.delete(`/results/${analysisId}`);

// ══════════════════════════════════════════════════════════════
// System
// ══════════════════════════════════════════════════════════════

/** Health check / liveness probe. */
export const healthCheck = async () => client.get('/health');

export default client;
