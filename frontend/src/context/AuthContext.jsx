import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('najah_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Validate the stored token against /api/auth/me on mount
  useEffect(() => {
    const token = localStorage.getItem('najah_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/api/auth/me')
      .then((res) => {
        const userData = res.data?.user || res.data;
        if (userData?.authenticated === false) {
          throw new Error('Session invalide');
        }
        setUser(userData);
        localStorage.setItem('najah_user', JSON.stringify(userData));
      })
      .catch(() => {
        // Token is invalid or expired — clean up
        localStorage.removeItem('najah_token');
        localStorage.removeItem('najah_user');
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  /**
   * Persist token + user data after a successful login.
   * @param {string} token - JWT token string
   * @param {object} userData - user object returned by the server
   */
  const login = useCallback((token, userData) => {
    localStorage.setItem('najah_token', token);
    localStorage.setItem('najah_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  const updateUser = useCallback((patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem('najah_user', JSON.stringify(next));
      return next;
    });
  }, []);

  /**
   * Clear local state, notify the server, and redirect to /login.
   */
  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // Ignore server errors during logout
    } finally {
      localStorage.removeItem('najah_token');
      localStorage.removeItem('najah_user');
      setUser(null);
      window.location.href = '/';
    }
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    login,
    logout,
    setUser,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth doit être utilisé à l\'intérieur d\'un AuthProvider');
  }
  return ctx;
}

export default AuthContext;
