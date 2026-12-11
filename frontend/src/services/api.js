import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const TOKEN_KEY = 'qs_token';

const api = axios.create({ baseURL: API_URL, timeout: 15000 });

api.interceptors.request.use((config) => {
  const t = localStorage.getItem(TOKEN_KEY);
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

// Unwrap { success, data } and normalise errors to { status, code, message, details }
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const body = err.response?.data?.error;
    const e = new Error(body?.message || (err.code === 'ECONNABORTED' ? 'Request timed out' : err.response ? 'Something went wrong' : 'Cannot reach the server. Is the backend running?'));
    e.status = err.response?.status; e.code = body?.code; e.details = body?.details;
    if (e.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('qs:logout'));
    }
    return Promise.reject(e);
  },
);

/** All calls return the `data` payload (or throw). */
const get = (u, params) => api.get(u, { params }).then((r) => r.data);
const post = (u, body) => api.post(u, body).then((r) => r.data);
const put = (u, body) => api.put(u, body).then((r) => r.data);
const patch = (u, body) => api.patch(u, body).then((r) => r.data);
const del = (u) => api.delete(u).then((r) => r.data);
export default { get, post, put, patch, del, raw: api };
