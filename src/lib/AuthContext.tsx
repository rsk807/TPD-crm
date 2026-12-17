import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api";

/**
 * Roles that bypass every permission check. Mirrors backend SUPER_ROLES.
 * "admin" is deliberately NOT here — it is one level below and is driven purely by
 * its permission set, so the UI must gate it on permissions like any other role.
 */
const SUPER_ROLES = ['super admin'];

type RoleEntry = string | { id?: string; name?: string };

export function isSuperAdmin(u: { roles?: RoleEntry[]; role?: string; isSuperAdmin?: boolean } | null): boolean {
  if (!u) return false;
  if (u.isSuperAdmin) return true;
  return (u.roles ?? [])
    .map((r) => (typeof r === 'string' ? r : r?.name ?? '').toLowerCase())
    .some(n => SUPER_ROLES.includes(n));
}

import { registerGlobalEntities, registerUserAvatar } from "./resolvers";

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatar?: string | null;
  mobile?: string | null;
  designation?: string | null;
  timezone?: string | null;
  employeeCode?: string | null;
  roles: RoleEntry[];
  role: string;
  isSuperAdmin?: boolean;
  permissions?: string[];
  department?: { id?: string; name?: string } | null;
  location?: { id?: string; name?: string } | null;
  createdAt?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  login: (credentials: { email: string; password: string }) => Promise<boolean>;
  logout: () => Promise<void>;
  updateUser: (updatedFields: Partial<User>) => void;
  refreshUser: () => Promise<void>;
  hasRole: (roleName: string) => boolean;
  hasPermission: (permissionName: string) => boolean;
  canAccess: (required: string | string[]) => boolean;
  can: (permissionName: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const response = await api.get('/auth/me');
      if (response.success && response.data) {
        setUser(response.data);
        registerGlobalEntities([response.data], 'user');
        if (response.data.avatar) {
          registerUserAvatar(response.data.id, response.data.avatar);
        }
      } else {
        localStorage.removeItem('token');
        setUser(null);
      }
    } catch (error) {
      console.error("Auth check failed", error);
      localStorage.removeItem('token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();

    const handleProfileUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Partial<User> & { id?: string }>).detail;
      if (detail && detail.id) {
        setUser(prev => {
          if (!prev || prev.id !== detail.id) return prev;
          const updated = { ...prev, ...detail };
          registerGlobalEntities([updated], 'user');
          if (updated.avatar !== undefined) {
            registerUserAvatar(updated.id, updated.avatar || '');
          }
          return updated;
        });
      }
    };

    window.addEventListener('profile-updated', handleProfileUpdated);
    return () => {
      window.removeEventListener('profile-updated', handleProfileUpdated);
    };
  }, []);

  const updateUser = (updatedFields: Partial<User>) => {
    setUser(prev => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      registerGlobalEntities([updated], 'user');
      if (updated.avatar !== undefined) {
        registerUserAvatar(updated.id, updated.avatar || '');
      }
      return updated;
    });

    // Broadcast globally to all listening CRM components
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent('profile-updated', { detail: { ...user, ...updatedFields } }));
    }
  };

  const refreshUser = async () => {
    await checkAuth();
  };

  const login = async (credentials: { email: string; password: string }) => {
    try {
      const response = await api.post('/auth/login', credentials);
      if (response.success && response.data.token) {
        localStorage.setItem('token', response.data.token);
        await checkAuth();
        return true;
      }
      return false;
    } catch (error) {
      console.error("Login Error:", error);
      return false;
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout', {});
    } catch (error) {
      console.error("Logout Error:", error);
    } finally {
      localStorage.removeItem('token');
      setUser(null);
    }
  };

  const getNormalizedRoles = (u: User | null) =>
    u?.roles?.map((r) => (typeof r === 'string' ? r : r.name || '').toLowerCase()) || [];

  const admin = isSuperAdmin(user);

  const hasRole = (roleName: string): boolean => {
    if (!user) return false;
    return admin || getNormalizedRoles(user).includes(roleName.toLowerCase()) || user.role?.toLowerCase() === roleName.toLowerCase();
  };

  const canAccess = (required: string | string[]): boolean => {
    if (!user) return false;
    if (admin) return true;

    const granted = user.permissions ?? [];
    return Array.isArray(required)
      ? required.some(p => granted.includes(p))
      : granted.includes(required);
  };

  const hasPermission = canAccess;
  const can = canAccess;

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin: admin, login, logout, updateUser, refreshUser, hasRole, hasPermission, canAccess, can }}>
      {loading ? (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="flex flex-col items-center space-y-4">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300 font-sans tracking-wide">Loading TPD_CRM...</p>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export function usePermission() {
  const { can, canAccess, isAdmin } = useAuth();
  return { can, canAccess, isAdmin };
}
