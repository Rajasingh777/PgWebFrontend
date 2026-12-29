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
import { toast } from 'sonner';
import {
  apiRequest,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  getStoredTenantId,
  setStoredAuditReason,
  setStoredTenantId,
  setTokens,
} from '@/lib/api-client';
import type {
  AuthTokensResponse,
  LoginPayload,
  MeResponse,
  Membership,
  PlatformUser,
  PropertyItem,
  RegisterPayload,
  TenantContextResponse,
  TenantModulesMap,
  TenantProfile,
  UserProfile,
} from '@/types/api';

const PROPERTY_STORAGE_KEY = 'staysphere_property_id';

export interface ModuleAccess {
  dashboard: boolean;
  properties: boolean;
  residents: boolean;
  finance: boolean;
  expenses: boolean;
  operations: boolean;
  approvals: boolean;
  reports: boolean;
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
  approvals: true,
  reports: true,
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
  selectedPropertyId: string;
  setSelectedPropertyId: (propertyId: string) => void;
  orgProperties: PropertyItem[];
  activeMembership: Membership | null;
  hasActiveOrgContext: boolean;
  isRootViewingOrg: boolean;
  tenantProfile: TenantProfile | null;
  permissions: string[];
  enabledModules: TenantModulesMap;
  moduleAccess: ModuleAccess;
  hasPermission: (permissionKey: string) => boolean;
  isModuleEnabled: (moduleKey: string) => boolean;
  isPlatformUser: boolean;
  isOrgOwner: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<MeResponse>;
  register: (payload: RegisterPayload) => Promise<MeResponse>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<MeResponse | null>;
  selectTenant: (tenantId: string) => Promise<void>;
  enterOrganizationAsRoot: (tenantId: string, auditReason?: string) => Promise<void>;
  exitRootOrganization: () => void;
  refreshTenantProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getStoredPropertyId(): string {
  if (typeof window === 'undefined') return 'ALL';
  return window.localStorage.getItem(PROPERTY_STORAGE_KEY) || 'ALL';
}

function setStoredPropertyId(propertyId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PROPERTY_STORAGE_KEY, propertyId);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [platformUser, setPlatformUser] = useState<PlatformUser | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [selectedPropertyId, setSelectedPropertyIdState] = useState<string>('ALL');
  const [orgProperties, setOrgProperties] = useState<PropertyItem[]>([]);
  const [tenantProfile, setTenantProfile] = useState<TenantProfile | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [enabledModules, setEnabledModules] = useState<TenantModulesMap>({});
  const [isLoading, setIsLoading] = useState(true);

  const setSelectedPropertyId = useCallback((propertyId: string) => {
    setSelectedPropertyIdState(propertyId);
    setStoredPropertyId(propertyId);
  }, []);

  const loadTenantContext = useCallback(async (tenantId: string) => {
    try {
      const ctx = await apiRequest<TenantContextResponse>('/tenant/context', {
        tenantIdOverride: tenantId,
      });
      setTenantProfile(ctx.tenant);
      setOrgProperties(ctx.properties ?? []);
      setPermissions(ctx.permissions ?? []);
      setEnabledModules(ctx.enabledModules ?? {});

      const storedProp = getStoredPropertyId();
      const validProp =
        storedProp === 'ALL' ||
        (ctx.properties ?? []).some((p) => p.id === storedProp);
      const nextProp = validProp ? storedProp : 'ALL';
      setSelectedPropertyIdState(nextProp);
      setStoredPropertyId(nextProp);
    } catch {
      setTenantProfile(null);
      setOrgProperties([]);
      setPermissions([]);
      setEnabledModules({});
      setSelectedPropertyIdState('ALL');
    }
  }, []);

  const refreshMe = useCallback(async (): Promise<MeResponse | null> => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setMemberships([]);
      setPlatformUser(null);
      setSelectedTenantId(null);
      setTenantProfile(null);
      setOrgProperties([]);
      setPermissions([]);
      setEnabledModules({});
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
        (me.platformUser && storedTenant ? null : me.memberships?.[0] ?? null);
      const nextTenantId =
        me.platformUser && storedTenant
          ? storedTenant
          : matchedMembership?.tenant_id ?? null;

      setSelectedTenantId(nextTenantId);
      setStoredTenantId(nextTenantId);

      if (nextTenantId) {
        await loadTenantContext(nextTenantId);
      } else {
        setTenantProfile(null);
        setOrgProperties([]);
        setPermissions([]);
        setEnabledModules({});
      }

      return me;
    } catch {
      setUser(null);
      setMemberships([]);
      setPlatformUser(null);
      setSelectedTenantId(null);
      setTenantProfile(null);
      setOrgProperties([]);
      setPermissions([]);
      setEnabledModules({});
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

  useEffect(() => {
    function handleModuleDisabled(ev: Event) {
      const customEv = ev as CustomEvent<{
        moduleKey?: string;
        message?: string;
      }>;
      const moduleKey = customEv.detail?.moduleKey;
      const message =
        customEv.detail?.message ||
        'This module is disabled for the current organization.';
      if (moduleKey) {
        setEnabledModules((prev) => ({ ...prev, [moduleKey]: false }));
      }
      toast.info(message, {
        id: moduleKey ? `module-disabled-${moduleKey}` : 'module-disabled',
      });
      if (selectedTenantId) {
        void loadTenantContext(selectedTenantId);
      }
    }
    window.addEventListener('staysphere:module-disabled', handleModuleDisabled);
    return () => {
      window.removeEventListener(
        'staysphere:module-disabled',
        handleModuleDisabled,
      );
    };
  }, [selectedTenantId, loadTenantContext]);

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
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(PROPERTY_STORAGE_KEY);
      }
      setUser(null);
      setMemberships([]);
      setPlatformUser(null);
      setSelectedTenantId(null);
      setSelectedPropertyIdState('ALL');
      setTenantProfile(null);
      setOrgProperties([]);
      setPermissions([]);
      setEnabledModules({});
      router.replace('/login');
    }
  }, [router]);

  const selectTenant = useCallback(
    async (tenantId: string) => {
      setSelectedTenantId(tenantId);
      setStoredTenantId(tenantId);
      setStoredAuditReason(null);
      setSelectedPropertyId('ALL');
      await loadTenantContext(tenantId);
    },
    [loadTenantContext, setSelectedPropertyId],
  );

  const enterOrganizationAsRoot = useCallback(
    async (tenantId: string, auditReason?: string) => {
      setSelectedTenantId(tenantId);
      setStoredTenantId(tenantId);
      setStoredAuditReason(
        auditReason?.trim() || 'Root Owner organization management',
      );
      setSelectedPropertyId('ALL');
      await loadTenantContext(tenantId);
    },
    [loadTenantContext, setSelectedPropertyId],
  );

  const exitRootOrganization = useCallback(() => {
    setStoredAuditReason(null);
    const ownTenant = memberships[0]?.tenant_id ?? null;
    setSelectedTenantId(ownTenant);
    setStoredTenantId(ownTenant);
    setSelectedPropertyId('ALL');
    if (!ownTenant) {
      setTenantProfile(null);
      setOrgProperties([]);
      setPermissions([]);
      setEnabledModules({});
    }
  }, [memberships, setSelectedPropertyId]);

  const refreshTenantProfile = useCallback(async () => {
    if (selectedTenantId) {
      await loadTenantContext(selectedTenantId);
    }
  }, [selectedTenantId, loadTenantContext]);

  const activeMembership = useMemo(
    () => memberships.find((m) => m.tenant_id === selectedTenantId) ?? null,
    [memberships, selectedTenantId],
  );

  const isRootViewingOrg = Boolean(platformUser && selectedTenantId);
  const hasActiveOrgContext = Boolean(activeMembership || isRootViewingOrg);
  const isOrgOwner = Boolean(activeMembership?.is_owner);

  const hasPermission = useCallback(
    (permissionKey: string) => {
      if (isOrgOwner || isRootViewingOrg) return true;
      return permissions.includes(permissionKey);
    },
    [isOrgOwner, isRootViewingOrg, permissions],
  );

  const isModuleEnabled = useCallback(
    (moduleKey: string) => {
      return enabledModules[moduleKey] !== false;
    },
    [enabledModules],
  );

  const moduleAccess = useMemo<ModuleAccess>(() => {
    if (!hasActiveOrgContext) return FULL_ACCESS;
    const anyOpsEnabled =
      isModuleEnabled('complaints') ||
      isModuleEnabled('gatePass') ||
      isModuleEnabled('visitors') ||
      isModuleEnabled('assets') ||
      isModuleEnabled('utilities') ||
      isModuleEnabled('mess') ||
      isModuleEnabled('laundry') ||
      isModuleEnabled('housekeeping') ||
      isModuleEnabled('staff');
    const anyOpsPerm =
      hasPermission('complaint.view') ||
      hasPermission('asset.view') ||
      hasPermission('room.view');

    return {
      dashboard: isModuleEnabled('dashboard') && hasPermission('dashboard.view'),
      properties: isModuleEnabled('properties') && hasPermission('property.view'),
      residents: isModuleEnabled('residents') && hasPermission('resident.view'),
      finance: isModuleEnabled('finance') && hasPermission('fee.view'),
      expenses: isModuleEnabled('expenses') && hasPermission('expense.view'),
      operations: anyOpsEnabled && anyOpsPerm,
      approvals: isModuleEnabled('approvals'),
      reports: isModuleEnabled('reports') && hasPermission('dashboard.view'),
      members: hasPermission('tenant.members.view'),
      roles: hasPermission('role.view'),
      subscription: hasPermission('tenant.subscription.view'),
      settings: hasPermission('tenant.settings.view'),
    };
  }, [hasActiveOrgContext, isModuleEnabled, hasPermission]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      memberships,
      platformUser,
      selectedTenantId,
      selectedPropertyId,
      setSelectedPropertyId,
      orgProperties,
      activeMembership,
      hasActiveOrgContext,
      isRootViewingOrg,
      tenantProfile,
      permissions,
      enabledModules,
      moduleAccess,
      hasPermission,
      isModuleEnabled,
      isPlatformUser: Boolean(platformUser),
      isOrgOwner,
      isLoading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshMe,
      selectTenant,
      enterOrganizationAsRoot,
      exitRootOrganization,
      refreshTenantProfile,
    }),
    [
      user,
      memberships,
      platformUser,
      selectedTenantId,
      selectedPropertyId,
      setSelectedPropertyId,
      orgProperties,
      activeMembership,
      hasActiveOrgContext,
      isRootViewingOrg,
      tenantProfile,
      permissions,
      enabledModules,
      moduleAccess,
      hasPermission,
      isModuleEnabled,
      isOrgOwner,
      isLoading,
      login,
      register,
      logout,
      refreshMe,
      selectTenant,
      enterOrganizationAsRoot,
      exitRootOrganization,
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
