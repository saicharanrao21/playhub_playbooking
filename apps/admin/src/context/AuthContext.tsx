import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ApiUser } from '@playhub/api-contracts';
import { apiRequest, tokenStore } from '../api/client';

export type AdminUser = Pick<
  ApiUser,
  'id' | 'email' | 'fullName' | 'isPlatformAdmin' | 'platformRole'
>;

interface AuthContextValue {
  user: AdminUser | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isAllowedAdmin = (u: any): boolean => {
    if (!u) return false;
    if (u.isPlatformAdmin) return true;
    const role = String(u.platformRole || '').toUpperCase();
    if (['PLATFORM_ADMIN', 'PLAYHUB_SUPER_ADMIN', 'PLAYHUB_ADMIN'].includes(role)) return true;
    const memRoles: string[] = (u.memberships || []).flatMap((m: any) =>
      (m.roles || []).map((r: any) => String(r.name || '').toUpperCase()),
    );
    return memRoles.some((r) => ['PLATFORM_ADMIN', 'PLAYHUB_SUPER_ADMIN', 'PLAYHUB_ADMIN'].includes(r));
  };

  const refreshUser = async () => {
    const token = tokenStore.getAccess();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest('/auth/me');
      if (!isAllowedAdmin(me)) {
        tokenStore.clear();
        setUser(null);
        setError('Access denied: Platform Administrator role required.');
      } else {
        setUser(me);
        setError(null);
      }
    } catch {
      tokenStore.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    setError(null);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      const me = await apiRequest('/auth/me');
      if (!isAllowedAdmin(me)) {
        tokenStore.clear();
        setError('This account does not have Platform Administrator privileges.');
        return false;
      }
      setUser(me);
      return true;
    } catch (e: any) {
      setError(e.message || 'Sign in failed');
      return false;
    }
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {}
    tokenStore.clear();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
