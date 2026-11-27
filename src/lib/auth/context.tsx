"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  DEFAULT_ROLE_PERMISSIONS,
  PRESEEDED_PERSONAS,
  type PermissionKey,
  type RolePermissions,
  type UserPersona,
  type UserRole,
} from "./types";

interface AuthContextValue {
  user: UserPersona;
  permissions: RolePermissions;
  allPersonas: UserPersona[];
  rolePermissions: Record<UserRole, RolePermissions>;
  switchPersona: (personaId: string) => void;
  updateRolePermission: (role: UserRole, key: PermissionKey, value: boolean) => void;
  resetPermissions: () => void;
  login: (email: string) => boolean;
  signup: (name: string, email: string) => boolean;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY_USER = "kestrel_active_user_id";
const STORAGE_KEY_PERMS = "kestrel_role_permissions_v1";
const STORAGE_KEY_CUSTOM_USERS = "kestrel_custom_users_v1";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPersona>(PRESEEDED_PERSONAS[0]);
  const [allPersonas, setAllPersonas] = useState<UserPersona[]>(PRESEEDED_PERSONAS);
  const [rolePermissions, setRolePermissions] = useState<Record<UserRole, RolePermissions>>(
    DEFAULT_ROLE_PERMISSIONS
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);

  // Load state from localStorage on mount
  useEffect(() => {
    try {
      // 1. Load custom users
      const storedUsers = localStorage.getItem(STORAGE_KEY_CUSTOM_USERS);
      let mergedPersonas = PRESEEDED_PERSONAS;
      if (storedUsers) {
        const parsed = JSON.parse(storedUsers);
        if (Array.isArray(parsed)) {
          mergedPersonas = [...PRESEEDED_PERSONAS, ...parsed];
          setAllPersonas(mergedPersonas);
        }
      }

      // 2. Load active user
      const storedUserId = localStorage.getItem(STORAGE_KEY_USER);
      if (storedUserId) {
        const found = mergedPersonas.find((p) => p.id === storedUserId);
        if (found) {
          setUser(found);
          setIsAuthenticated(true);
        }
      }

      // 3. Load permission overrides
      const storedPerms = localStorage.getItem(STORAGE_KEY_PERMS);
      if (storedPerms) {
        const parsedPerms = JSON.parse(storedPerms);
        setRolePermissions((prev) => ({ ...prev, ...parsedPerms }));
      }
    } catch {
      // Fallback silently to defaults
    }
  }, []);

  const switchPersona = (personaId: string) => {
    const target = allPersonas.find((p) => p.id === personaId);
    if (target) {
      setUser(target);
      setIsAuthenticated(true);
      try {
        localStorage.setItem(STORAGE_KEY_USER, target.id);
      } catch {}
    }
  };

  const updateRolePermission = (role: UserRole, key: PermissionKey, value: boolean) => {
    // Only Super Admin can modify permissions
    if (user.role !== "SUPER_ADMIN") return;

    setRolePermissions((prev) => {
      const updated = {
        ...prev,
        [role]: {
          ...prev[role],
          [key]: value,
        },
      };
      try {
        localStorage.setItem(STORAGE_KEY_PERMS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const resetPermissions = () => {
    if (user.role !== "SUPER_ADMIN") return;
    setRolePermissions(DEFAULT_ROLE_PERMISSIONS);
    try {
      localStorage.removeItem(STORAGE_KEY_PERMS);
    } catch {}
  };

  const login = (email: string): boolean => {
    const clean = email.trim().toLowerCase();
    const found = allPersonas.find((p) => p.email.toLowerCase() === clean);
    if (found) {
      setUser(found);
      setIsAuthenticated(true);
      try {
        localStorage.setItem(STORAGE_KEY_USER, found.id);
      } catch {}
      return true;
    }
    return false;
  };

  const signup = (name: string, email: string): boolean => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (!cleanEmail || !cleanName) return false;

    const existing = allPersonas.find((p) => p.email.toLowerCase() === cleanEmail);
    if (existing) {
      setUser(existing);
      setIsAuthenticated(true);
      try {
        localStorage.setItem(STORAGE_KEY_USER, existing.id);
      } catch {}
      return true;
    }

    const initials = cleanName
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const newUser: UserPersona = {
      id: `user_${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      role: "OPERATIONS_ANALYST",
      title: "Supply Chain Operations Analyst",
      department: "Logistics Analytics",
      avatarInitials: initials || "AN",
      avatarBgColor: "#5f6368",
      preferredUnit: "cases",
    };

    const updatedPersonas = [...allPersonas, newUser];
    setAllPersonas(updatedPersonas);
    setUser(newUser);
    setIsAuthenticated(true);

    try {
      localStorage.setItem(STORAGE_KEY_USER, newUser.id);
      const customOnly = updatedPersonas.filter(
        (p) => !PRESEEDED_PERSONAS.some((seed) => seed.id === p.id)
      );
      localStorage.setItem(STORAGE_KEY_CUSTOM_USERS, JSON.stringify(customOnly));
    } catch {}

    return true;
  };

  const logout = () => {
    setIsAuthenticated(false);
    try {
      localStorage.removeItem(STORAGE_KEY_USER);
    } catch {}
  };

  const permissions = rolePermissions[user.role] || DEFAULT_ROLE_PERMISSIONS.OPERATIONS_ANALYST;

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        allPersonas,
        rolePermissions,
        switchPersona,
        updateRolePermission,
        resetPermissions,
        login,
        signup,
        logout,
        isAuthenticated,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
