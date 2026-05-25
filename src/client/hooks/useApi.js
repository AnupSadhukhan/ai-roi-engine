import { useState, useCallback, useRef, useEffect } from 'react';

// ---- Simple toast system ----
let toastListeners = [];
let toastId = 0;

export function addToast(message, type = 'error', duration = 5000) {
  const id = ++toastId;
  const toast = { id, message, type, duration };
  toastListeners.forEach((fn) => fn(toast));
  return id;
}

export function useToasts() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handler = (toast) => {
      setToasts((prev) => [...prev, toast]);
      if (toast.duration > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== toast.id));
        }, toast.duration);
      }
    };
    toastListeners.push(handler);
    return () => {
      toastListeners = toastListeners.filter((fn) => fn !== handler);
    };
  }, []);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, dismiss };
}

// ---- Auth helpers ----
const TOKEN_KEY = 'ai_roi_token';
const USER_KEY = 'ai_roi_user';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

// ---- API hook ----
export function useApi() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const request = useCallback(async (url, options = {}) => {
    // Abort previous in-flight request if any
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    try {
      const res = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      if (res.status === 401) {
        clearAuth();
        window.location.href = '/login';
        throw new Error('Session expired');
      }

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const msg = data?.error || data?.message || `Request failed (${res.status})`;
        throw new Error(msg);
      }

      return data;
    } catch (err) {
      if (err.name === 'AbortError') return undefined;
      setError(err.message);
      addToast(err.message, 'error');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const get = useCallback((url) => request(url, { method: 'GET' }), [request]);

  const post = useCallback(
    (url, body) => request(url, { method: 'POST', body: JSON.stringify(body) }),
    [request]
  );

  const put = useCallback(
    (url, body) => request(url, { method: 'PUT', body: JSON.stringify(body) }),
    [request]
  );

  const del = useCallback((url) => request(url, { method: 'DELETE' }), [request]);

  return { get, post, put, del, loading, error };
}

export default useApi;
