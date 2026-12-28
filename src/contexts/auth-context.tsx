'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  ApiError,
  apiRequest,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  getStoredTenantId,
  setStoredTenantId,
  setTokens,
} from '@/lib/api-client';
import type {
  AuthTokensResponse,
  LoginPayload,
  MeResponse,
  Membership,
  PlatformUser,
  RegisterPayload,
  TenantProfile,
  UserProfile,
} from '@/types/api';

export interface ModuleAccess {
  dashboard: boolean;
  properties: boolean;
  residents: boolean;
  finance: boolean;
  expenses: boolean;
  operations: boolean;
  members: boolean;
  roles: boolean;
  subscription: boolean;
  settings: boolean;
}

const FULL_ACCESS: ModuleAccess = {
  dashboard: true,
  properties: true,
  residents: true,
  finance: true,
  expenses: true,
  operations: true,
  members: true,
  roles: true,
  subscription: true,
  settings: true,
};

interface AuthContextValue {
  user: UserProfile | null;
  memberships: Membership[];
  platformUser: PlatformUser | null;
  selectedTenantId: string | null;
  activeMembership: Membership | null;
  tenantProfile: TenantProfile | null;
  moduleAccess: ModuleAccess;
  isPlatformUser: boolean;
  isOrgOwner: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<MeResponse>;
  register: (payload: RegisterPayload) => Promise<MeResponse>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<MeResponse | null>;
  selectTenant: (tenantId: string) => Promise<void>;
  refreshTenantProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function probeEndpoint(path: string, tenantId: string): Promise<boolean> {
  try {
    await apiRequest(path, { tenantIdOverride: tenantId });
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.statusCode === 403) {
      return false;
    }
    return true;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [platformUser, setPlatformUser] = useState<PlatformUser | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [tenantProfile, setTenantProfile] = useState<TenantProfile | null>(null);
  const [moduleAccess, setModuleAccess] = useState<ModuleAccess>(FULL_ACCESS);
  const [isLoading, setIsLoading] = useState(true);

  const loadTenantContext = useCallback(
    async (tenantId: string, isOwner: boolean) => {
      try {
        const profile = await apiRequest<TenantProfile>('/tenant/profile', {
          tenantIdOverride: tenantId,
        });
        setTenantProfile(profile);
      } catch {
        setTenantProfile(null);
      }

      if (isOwner) {
        setModuleAccess(FULL_ACCESS);
        return;
      }

      const [
        dashboard,
        properties,
        residents,
        finance,
        expenses,
        operations,
        members,
        roles,
        subscription,
        settings,
      ] = await Promise.all([
        probeEndpoint('/reports/overview', tenantId),
        probeEndpoint('/properties', tenantId),
        probeEndpoint('/residents', tenantId),
        probeEndpoint('/finance/invoices', tenantId),
        probeEndpoint('/expenses', tenantId),
        probeEndpoint('/operations/complaints', tenantId),
        probeEndpoint('/tenant/members', tenantId),
        probeEndpoint('/roles', tenantId),
        probeEndpoint('/tenant/subscription', tenantId),
        probeEndpoint('/tenant/settings', tenantId),
      ]);

      setModuleAccess({
        dashboard,
        properties,
        residents,
        finance,
        expenses,
        operations,
        members,
        roles,
        subscription,
        settings,
      });
    },
    [],
  );

  const refreshMe = useCallback(async (): Promise<MeResponse | null> => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setMemberships([]);
      setPlatformUser(null);
      setSelectedTenantId(null);
      setTenantProfile(null);
      setModuleAccess(FULL_ACCESS);
      setIsLoading(false);
      return null;
    }

    try {
      const me = await apiRequest<MeResponse>('/auth/me');
      setUser(me.user);
      setMemberships(me.memberships ?? []);
      setPlatformUser(me.platformUser ?? null);

      const storedTenant = getStoredTenantId();
      const matchedMembership =
        me.memberships?.find((m) => m.tenant_id === storedTenant) ??
        me.memberships?.[0] ??
        null;
      const nextTenantId = matchedMembership?.tenant_id ?? null;

      setSelectedTenantId(nextTenantId);
      setStoredTenantId(nextTenantId);

      if (nextTenantId && matchedMembership) {
        await loadTenantContext(nextTenantId, matchedMembership.is_owner);
      } else {
        setTenantProfile(null);
        setModuleAccess(FULL_ACCESS);
      }

      return me;
    } catch {
      setUser(null);
      setMemberships([]);
      setPlatformUser(null);
      setSelectedTenantId(null);
      setTenantProfile(null);
      setModuleAccess(FULL_ACCESS);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [loadTenantContext]);

  useEffect(() => {
    const id = setTimeout(() => {
      void refreshMe();
    }, 0);
    return () => clearTimeout(id);
  }, [refreshMe]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<MeResponse> => {
      const res = await apiRequest<AuthTokensResponse>('/auth/login', {
        method: 'POST',
        body: payload,
        requiresAuth: false,
      });
      setTokens(res.accessToken, res.refreshToken);
      const me = await refreshMe();
      if (!me) {
        throw new Error('Failed to load user profile');
      }
      return me;
    },
    [refreshMe],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<MeResponse> => {
      const res = await apiRequest<AuthTokensResponse>('/auth/register', {
        method: 'POST',
        body: payload,
        requiresAuth: false,
      });
      setTokens(res.accessToken, res.refreshToken);
      const me = await refreshMe();
      if (!me) {
        throw new Error('Failed to load user profile');
      }
      return me;
    },
    [refreshMe],
  );

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await apiRequest('/auth/logout', {
          method: 'POST',
          body: { refreshToken },
          requiresAuth: false,
        });
      }
    } catch {
      // Ignore logout network failures and clear local session
    } finally {
      clearTokens();
      setUser(null);
      setMemberships([]);
      setPlatformUser(null);
      setSelectedTenantId(null);
      setTenantProfile(null);
      setModuleAccess(FULL_ACCESS);
      router.replace('/login');
    }
  }, [router]);

  const selectTenant = useCallback(
    async (tenantId: string) => {
      setSelectedTenantId(tenantId);
      setStoredTenantId(tenantId);
      const membership = memberships.find((m) => m.tenant_id === tenantId);
      await loadTenantContext(tenantId, Boolean(membership?.is_owner));
    },
    [memberships, loadTenantContext],
  );

  const refreshTenantProfile = useCallback(async () => {
    if (selectedTenantId) {
      const membership = memberships.find(
        (m) => m.tenant_id === selectedTenantId,
      );
      await loadTenantContext(selectedTenantId, Boolean(membership?.is_owner));
    }
  }, [selectedTenantId, memberships, loadTenantContext]);

  const activeMembership = useMemo(
    () => memberships.find((m) => m.tenant_id === selectedTenantId) ?? null,
    [memberships, selectedTenantId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      memberships,
      platformUser,
      selectedTenantId,
      activeMembership,
      tenantProfile,
      moduleAccess,
      isPlatformUser: Boolean(platformUser),
      isOrgOwner: Boolean(activeMembership?.is_owner),
      isLoading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshMe,
      selectTenant,
      refreshTenantProfile,
    }),
    [
      user,
      memberships,
      platformUser,
      selectedTenantId,
      activeMembership,
      tenantProfile,
      moduleAccess,
      isLoading,
      login,
      register,
      logout,
      refreshMe,
      selectTenant,
      refreshTenantProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
