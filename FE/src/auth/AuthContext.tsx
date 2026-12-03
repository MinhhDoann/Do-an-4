import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { AuthUser } from "../types";
import * as api from "../api/auth";

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // Ignore stale /me responses after sign-in, sign-out or a newer refresh.
  const generation = useRef(0);
  const mutating = useRef(false);

  const refresh = useCallback(async () => {
    if (mutating.current) return;
    const request = ++generation.current;
    setLoading(true);
    setError("");
    try {
      const currentUser = await api.getCurrentUser();
      if (request === generation.current) setUser(currentUser);
    } catch {
      if (request === generation.current) setError("Không kiểm tra được phiên đăng nhập. Vui lòng thử lại.");
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onFocus = () => { void refresh(); };
    window.addEventListener("focus", onFocus);
    return () => { generation.current++; window.removeEventListener("focus", onFocus); };
  }, [refresh]);

  async function login(email: string, password: string) {
    mutating.current = true;
    const request = ++generation.current;
    setLoading(true);
    try {
      const currentUser = await api.login(email, password);
      if (request === generation.current) { setUser(currentUser); setError(""); }
    } finally {
      mutating.current = false;
      if (request === generation.current) setLoading(false);
    }
  }

  async function logout() {
    // Retain the signed-in UI if the server could not invalidate the session.
    const request = ++generation.current;
    mutating.current = true;
    setLoading(true);
    try {
      await api.logout();
      if (request === generation.current) { setUser(null); setError(""); }
    } finally {
      mutating.current = false;
      if (request === generation.current) setLoading(false);
    }
  }

  return <AuthContext.Provider value={{ user, loading, error, refresh, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
