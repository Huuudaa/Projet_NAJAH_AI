import axios from 'axios';

const api = axios.create({
  baseURL: '',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Injecter le token JWT dans chaque requête
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('najah_token');
  if (token) config.headers['Authorization'] = `Bearer ${token}`;
  return config;
});

// Gestion globale des erreurs 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      const publicPaths = ['/login', '/register', '/terms', '/confirm-email'];
      const isPublic = publicPaths.some((p) => window.location.pathname.startsWith(p));
      if (!isPublic) {
        localStorage.removeItem('najah_token');
        localStorage.removeItem('najah_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

export default api;
