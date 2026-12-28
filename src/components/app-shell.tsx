'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  CreditCard,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: boolean;
}

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    memberships,
    selectedTenantId,
    activeMembership,
    tenantProfile,
    isPlatformUser,
    isOrgOwner,
    isLoading,
    isAuthenticated,
    selectTenant,
    logout,
  } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm text-slate-500">Loading workspace...</div>
      </div>
    );
  }

  // Dynamically build navigation based on user authority
  const platformNav: NavItem[] = isPlatformUser
    ? [
        {
          label: 'Platform Dashboard',
          href: '/platform',
          icon: LayoutDashboard,
        },
        {
          label: 'Organizations',
          href: '/platform/tenants',
          icon: Building2,
          matchPrefix: true,
        },
        {
          label: 'Subscription Plans',
          href: '/platform/plans',
          icon: CreditCard,
        },
        {
          label: 'Audit Logs',
          href: '/platform/audit-logs',
          icon: FileText,
        },
      ]
    : [];

  const orgNav: NavItem[] = activeMembership
    ? [
        { label: 'Organization', href: '/org', icon: LayoutDashboard },
        {
          label: 'Properties & Beds',
          href: '/properties',
          icon: Home,
          matchPrefix: true,
        },
        { label: 'Members', href: '/org/members', icon: Users },
        { label: 'Roles & Permissions', href: '/org/roles', icon: Shield },
        {
          label: 'Subscription & Usage',
          href: '/org/subscription',
          icon: CreditCard,
        },
        { label: 'Settings', href: '/org/settings', icon: Settings },
      ]
    : [];

  const initials =
    user?.full_name
      ?.split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ||
    user?.email?.[0]?.toUpperCase() ||
    'U';

  const authorityLabel = isPlatformUser
    ? 'Platform Owner'
    : isOrgOwner
      ? 'Organization Owner'
      : activeMembership
        ? 'Member (Scoped)'
        : 'No Organization';

  const isNavActive = (item: NavItem) => {
    if (item.matchPrefix) {
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    }
    return pathname === item.href;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
          <Building2 className="h-4 w-4" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold tracking-tight text-slate-900">
            StaySphere
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            Admin Console
          </span>
        </div>
      </div>

      {memberships.length > 0 && (
        <div className="border-b border-slate-200 p-4">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Organization
          </p>
          <Select
            value={selectedTenantId ?? undefined}
            onValueChange={(val) => {
              if (val) void selectTenant(val);
            }}
          >
            <SelectTrigger className="w-full bg-slate-50 text-left text-xs font-medium">
              <SelectValue placeholder="Select organization" />
            </SelectTrigger>
            <SelectContent>
              {memberships.map((m) => (
                <SelectItem key={m.tenant_id} value={m.tenant_id}>
                  <span className="truncate">
                    {m.tenant_id === selectedTenantId && tenantProfile?.name
                      ? tenantProfile.name
                      : `Org ${m.tenant_id.slice(0, 8)}`}
                    {m.is_owner ? ' (Owner)' : ''}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <nav className="flex-1 space-y-6 overflow-y-auto p-3">
        {platformNav.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Platform Root
            </p>
            {platformNav.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}

        {orgNav.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Organization
            </p>
            {orgNav.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      <Separator />
      <div className="p-3">
        <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span className="truncate font-medium">{authorityLabel}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                className={buttonVariants({
                  variant: 'outline',
                  size: 'icon',
                  className: 'lg:hidden',
                })}
              >
                <Menu className="h-4 w-4" />
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                {sidebarContent}
              </SheetContent>
            </Sheet>
            <div className="hidden items-center gap-2 sm:flex">
              {tenantProfile && (
                <Badge variant="secondary" className="font-medium">
                  {tenantProfile.name}
                </Badge>
              )}
              {isPlatformUser && (
                <Badge className="bg-indigo-600 text-white hover:bg-indigo-600">
                  Root Access
                </Badge>
              )}
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              className={buttonVariants({
                variant: 'ghost',
                className: 'flex items-center gap-2.5 px-2',
              })}
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-slate-900 text-xs text-white">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-left sm:block">
                <p className="text-sm font-medium leading-none text-slate-900">
                  {user?.full_name || 'User'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {user?.email || user?.phone}
                </p>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-0.5">
                  <span className="text-sm font-medium">
                    {user?.full_name || 'User'}
                  </span>
                  <span className="text-xs font-normal text-slate-500">
                    {authorityLabel}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => void logout()}
                className="text-red-600 focus:text-red-600"
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="text-sm text-slate-500">Loading workspace...</div>
        </div>
      }
    >
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
