import axios from 'axios';
import {
  filterSprintsLocal,
  normalizeSprint,
  normalizeSprints,
  sprintBasePath,
} from './sprintSource';

const RETRY_DELAYS_MS = [2500, 4500, 6500];
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
});

function emitWarming(attempt) {
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('sprint-retro:api-warming', { detail: { attempt } }));
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    if (response?.config?.__retryCount > 0) {
      emitWarming(0);
    }
    return response;
  },
  async (err) => {
    const config = err?.config;
    const status = err?.response?.status;
    const transient = !err?.response || RETRYABLE_STATUSES.has(status);
    const attempt = Number(config?.__retryCount || 0);

    if (config && !config.__skipRetry && transient && attempt < RETRY_DELAYS_MS.length) {
      config.__retryCount = attempt + 1;
      emitWarming(config.__retryCount);
      await sleep(RETRY_DELAYS_MS[attempt]);
      return api.request(config);
    }

    if (attempt > 0) {
      emitWarming(0);
    }
    return Promise.reject(err);
  },
);

function withNormalizedList(response) {
  return {
    ...response,
    data: normalizeSprints(response.data),
  };
}

function withNormalizedOne(response) {
  return {
    ...response,
    data: normalizeSprint(response.data),
  };
}

export function login(email, password) {
  return api.post('/auth/login', { email, password });
}

export function register(email, password) {
  return api.post('/auth/register', { email, password });
}

export function changePassword(oldPassword, newPassword) {
  return api.post('/auth/change-password', { oldPassword, newPassword });
}

export function fetchSprints(store = 'pg') {
  return api.get(sprintBasePath(store)).then(withNormalizedList);
}

export function fetchSprint(id, store = 'pg') {
  return api.get(`${sprintBasePath(store)}/${id}`).then(withNormalizedOne);
}

/**
 * Server-side search/filter.
 * PG uses GET query params (CDN-safe behind Render/Cloudflare). HTTP QUERY remains on the server for Lab 1 demos.
 * Mongo uses GET all + local filter.
 */
export async function searchSprints({ search, status, store = 'pg' } = {}) {
  if (store === 'mongo') {
    const response = await fetchSprints('mongo');
    return {
      ...response,
      data: filterSprintsLocal(response.data, { search, status }),
    };
  }

  const params = {};
  if (search !== undefined && search !== '') params.search = search;
  if (status !== undefined && status !== 'all') params.status = status;
  const response = await api.get('/sprints', { params });
  return withNormalizedList(response);
}

export function addSprint(item, store = 'pg') {
  return api.post(sprintBasePath(store), item).then(withNormalizedOne);
}

export function updateSprint(id, updated, store = 'pg') {
  return api.put(`${sprintBasePath(store)}/${id}`, updated).then(withNormalizedOne);
}

export function deleteSprint(id, store = 'pg') {
  return api.delete(`${sprintBasePath(store)}/${id}`);
}

export function addActionItem(sprintId, title, store = 'pg') {
  return api.post(`${sprintBasePath(store)}/${sprintId}/action-items`, { title });
}

export function updateActionItem(sprintId, itemId, changes, store = 'pg') {
  return api.patch(`${sprintBasePath(store)}/${sprintId}/action-items/${itemId}`, changes);
}

export function deleteActionItem(sprintId, itemId, store = 'pg') {
  return api.delete(`${sprintBasePath(store)}/${sprintId}/action-items/${itemId}`);
}

export function fetchProfile() {
  return api.get('/profile');
}

export function getErrorMessage(err) {
  const status = err?.response?.status;
  if (!err?.response || RETRYABLE_STATUSES.has(status)) {
    return 'Server is waking up or temporarily unavailable. Wait a few seconds and try again.';
  }
  return err?.response?.data?.error || err?.message || 'Request failed';
}

export default api;
