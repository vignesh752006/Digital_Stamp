import axios from 'axios';
import { auth } from '../firebase/config';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 15000,
});

// ── Request interceptor: attach the current user's Firebase ID token ──────────
api.interceptors.request.use(async (config) => {
  const user = auth.currentUser;
  if (user) {
    try {
      // forceRefresh=false uses cached token when still valid
      const token = await user.getIdToken(false);
      config.headers.Authorization = `Bearer ${token}`;
    } catch (_) {
      // Token fetch failed; request will proceed without auth header
    }
  }
  return config;
});

// ── Response interceptor: surface clean error objects ────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(error)
);

export default api;
