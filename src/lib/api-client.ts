import type { ApiResponse, AuthTokensResponse } from '@/types/api';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') ||
  'http://localhost:3000/api/v1';

const ACCESS_TOKEN_KEY = 'staysphere_access_token';
const REFRESH_TOKEN_KEY = 'staysphere_refresh_token';
const TENANT_ID_KEY = 'staysphere_tenant_id';
const AUDIT_REASON_KEY = 'staysphere_audit_reason';

export class ApiError extends Error {
  statusCode: number;
  errors: unknown;

  constructor(statusCode: number, message: string, errors?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors ?? null;
  }
}

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(TENANT_ID_KEY);
  window.localStorage.removeItem(AUDIT_REASON_KEY);
}

export function getStoredAuditReason(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(AUDIT_REASON_KEY);
}

export function setStoredAuditReason(reason: string | null): void {
  if (typeof window === 'undefined') return;
  if (reason) {
    window.localStorage.setItem(AUDIT_REASON_KEY, reason);
  } else {
    window.localStorage.removeItem(AUDIT_REASON_KEY);
  }
}

export function getStoredTenantId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TENANT_ID_KEY);
}

export function setStoredTenantId(tenantId: string | null): void {
  if (typeof window === 'undefined') return;
  if (tenantId) {
    window.localStorage.setItem(TENANT_ID_KEY, tenantId);
  } else {
    window.localStorage.removeItem(TENANT_ID_KEY);
  }
}

function isTenantScopedPath(path: string): boolean {
  return (
    path.startsWith('/tenant') ||
    path.startsWith('/roles') ||
    path.startsWith('/permissions') ||
    path.startsWith('/properties') ||
    path.startsWith('/residents') ||
    path.startsWith('/bookings') ||
    path.startsWith('/allocations') ||
    path.startsWith('/finance') ||
    path.startsWith('/expenses') ||
    path.startsWith('/operations') ||
    path.startsWith('/reports') ||
    path.startsWith('/files') ||
    path.startsWith('/designations') ||
    path.startsWith('/approvals') ||
    path.startsWith('/notifications')
  );
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;

    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) return false;

      const json = (await res.json()) as ApiResponse<AuthTokensResponse>;
      if (!json.success || !json.data?.accessToken || !json.data?.refreshToken) {
        return false;
      }

      setTokens(json.data.accessToken, json.data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  requiresAuth?: boolean;
  requiresTenant?: boolean;
  tenantIdOverride?: string;
  _isRetry?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    body,
    requiresAuth = true,
    requiresTenant = isTenantScopedPath(path),
    tenantIdOverride,
    _isRetry = false,
    headers: customHeaders,
    ...fetchOptions
  } = options;

  const headers = new Headers(customHeaders);
  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (requiresAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  if (requiresTenant) {
    const tenantId = tenantIdOverride ?? getStoredTenantId();
    if (!tenantId) {
      throw new ApiError(400, 'Please select an organization first.');
    }
    headers.set('x-tenant-id', tenantId);
    const auditReason = getStoredAuditReason();
    if (auditReason) {
      headers.set('x-audit-reason', auditReason);
    }
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOptions,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && requiresAuth && !_isRetry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, _isRetry: true });
    }
    clearTokens();
    if (
      typeof window !== 'undefined' &&
      !window.location.pathname.startsWith('/login') &&
      !window.location.pathname.startsWith('/register')
    ) {
      window.location.replace('/login');
    }
    throw new ApiError(401, 'Session expired. Please sign in again.');
  }

  let parsed: ApiResponse<T> | null = null;
  try {
    parsed = (await res.json()) as ApiResponse<T>;
  } catch {
    if (!res.ok) {
      throw new ApiError(res.status, res.statusText || 'Request failed');
    }
    throw new ApiError(res.status, 'Invalid server response');
  }

  if (!res.ok || !parsed.success) {
    const status = parsed?.statusCode ?? res.status;
    const msg =
      Array.isArray(parsed?.message)
        ? parsed.message.join(', ')
        : parsed?.message || res.statusText || 'Request failed';
    if (status === 403 && typeof window !== 'undefined') {
      const match = /Module\s+['"]?([a-zA-Z0-9_]+)['"]?\s+is\s+disabled/i.exec(
        msg,
      );
      if (match) {
        window.dispatchEvent(
          new CustomEvent('staysphere:module-disabled', {
            detail: { moduleKey: match[1], message: msg },
          }),
        );
      }
    }
    throw new ApiError(status, msg, parsed?.errors);
  }

  return parsed.data as T;
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof ApiError) {
    if (error.statusCode === 403) {
      return error.message || 'You do not have permission to perform this action.';
    }
    return error.message || fallback;
  }
  if (error instanceof Error) {
    return error.message || fallback;
  }
  return fallback;
}
