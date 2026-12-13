/**
 * api/client.js — Central API client for the ScrapeLens frontend.
 *
 * All fetch() calls go through here. This makes it easy to:
 *  - Change the base URL in one place (e.g. when deploying to production)
 *  - Add auth headers later (JWT tokens for user login)
 *  - Handle global error behaviour
 */

import { getToken } from './auth';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

async function request(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    headers,
    ...options,
  });
  return res;
}

// ── Scraping ────────────────────────────────────────────────────────────────

export const startScrape = (payload) =>
  request('/api/scrape', { method: 'POST', body: JSON.stringify(payload) });

export const getStatus = (jobId) =>
  request(`/api/status/${jobId}`);

export const stopJob = (jobId) =>
  request(`/api/stop/${jobId}`, { method: 'POST' });

export const continueScrape = (jobId) =>
  request(`/api/continue_scrape/${jobId}`, { method: 'POST' });

// ── Downloads ───────────────────────────────────────────────────────────────

export const getDownloadZipUrl = (jobId) => {
  const token = getToken();
  return `${API_BASE}/api/download/${jobId}?token=${token}`;
};

export const getDownloadUrlsUrl = (jobId) => {
  const token = getToken();
  return `${API_BASE}/api/download_urls/${jobId}?token=${token}`;
};

// ── History ─────────────────────────────────────────────────────────────────

export const getHistory = () =>
  request('/api/history');

// Developer formats (JSON / HTML) of one page, read from the job's ZIP on demand.
export const getPageFile = (jobId, path, format) =>
  request(`/api/history/${jobId}/file?format=${encodeURIComponent(format)}&path=${encodeURIComponent(path)}`);

export const getHistoryPreview = (jobId) =>
  request(`/api/history/${jobId}/preview`);

export const deleteHistoryEntry = (jobId) =>
  request(`/api/history/${jobId}`, { method: 'DELETE' });

// ── Admin (only works for admin accounts; the server enforces this) ─────────

async function adminGet(path, params = {}) {
  const query = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  const res = await request(`/api/admin/${path}${query ? `?${query}` : ''}`);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try { message = (await res.json()).error || message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  return res.json();
}

export const getAdminOverview = () => adminGet('overview');
export const getAdminUsers = (params) => adminGet('users', params);
export const getAdminUser = (id) => adminGet(`users/${id}`);
export const getAdminActivity = (params) => adminGet('activity', params);
export const getAdminJobs = (params) => adminGet('jobs', params);
export const getAdminWebsites = (params) => adminGet('websites', params);
