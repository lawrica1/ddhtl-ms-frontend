import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// For multipart/FormData requests, remove the default Content-Type so the
// browser can set it automatically with the correct boundary, and use a
// longer timeout since Gemini processing can take up to 2 minutes.
api.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
    config.timeout = 120000; // 2 minutes for file upload + AI processing
  }
  return config;
});

// Restore token on page load
const token = localStorage.getItem('ddhtlms_token');
if (token) {
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

// Guard against multiple concurrent 401 responses all triggering a redirect
let isRedirectingToLogin = false;

// Response interceptor — handle 401 and 502 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && !isRedirectingToLogin) {
      isRedirectingToLogin = true;
      localStorage.removeItem('ddhtlms_token');
      localStorage.removeItem('ddhtlms_user');
      delete api.defaults.headers.common['Authorization'];
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
