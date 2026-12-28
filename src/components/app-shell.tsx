'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BarChart3,
  Building2,
  CalendarCheck,
  CheckSquare,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Store,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { cn } from '@/lib/utils';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { NotificationBell } from '@/components/notification-bell';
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
  DropdownMenuGroup,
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
  visible?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    memberships,
    selectedTenantId,
    activeMembership,
    hasActiveOrgContext,
    isRootViewingOrg,
    tenantProfile,
    moduleAccess,
    isPlatformUser,
    isOrgOwner,
    isLoading,
    isAuthenticated,
    selectTenant,
    exitRootOrganization,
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

  const navGroups: NavGroup[] = [];

  if (isPlatformUser) {
    navGroups.push({
      title: 'Platform Root',
      items: [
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
          label: 'SaaS Subscriptions',
          href: '/platform/subscriptions',
          icon: Receipt,
        },
        {
          label: 'Platform Users',
          href: '/platform/users',
          icon: UserCog,
        },
        {
          label: 'Platform Roles',
          href: '/platform/roles',
          icon: Shield,
        },
        {
          label: 'Global Settings',
          href: '/platform/settings',
          icon: Sliders,
        },
        {
          label: 'Audit Logs',
          href: '/platform/audit-logs',
          icon: FileText,
        },
      ],
    });
  }

  if (hasActiveOrgContext) {
    const coreItems: NavItem[] = [
      {
        label: 'Analytics Dashboard',
        href: '/dashboard',
        icon: BarChart3,
        visible: moduleAccess.dashboard,
      },
      {
        label: 'Announcements',
        href: '/announcements',
        icon: Megaphone,
        visible: moduleAccess.dashboard,
      },
      {
        label: 'Properties & Beds',
        href: '/properties',
        icon: Home,
        matchPrefix: true,
        visible: moduleAccess.properties,
      },
      {
        label: 'Residents',
        href: '/residents',
        icon: UserCheck,
        visible: moduleAccess.residents,
      },
      {
        label: 'Bookings & Beds',
        href: '/bookings',
        icon: CalendarCheck,
        visible: moduleAccess.residents,
      },
    ].filter((i) => i.visible !== false);

    if (coreItems.length > 0) {
      navGroups.push({ title: 'Stay Operations', items: coreItems });
    }

    const financeItems: NavItem[] = [
      {
        label: 'Fee Types & Plans',
        href: '/finance/fees',
        icon: FileSpreadsheet,
        visible: moduleAccess.finance,
      },
      {
        label: 'Invoices',
        href: '/finance/invoices',
        icon: Receipt,
        visible: moduleAccess.finance,
      },
      {
        label: 'Payments & Refunds',
        href: '/finance/payments',
        icon: Wallet,
        visible: moduleAccess.finance,
      },
      {
        label: 'Security Deposits',
        href: '/finance/deposits',
        icon: CreditCard,
        visible: moduleAccess.finance,
      },
      {
        label: 'Expenses',
        href: '/expenses',
        icon: Receipt,
        visible: moduleAccess.expenses,
      },
      {
        label: 'Vendors',
        href: '/vendors',
        icon: Store,
        visible: moduleAccess.expenses,
      },
    ].filter((i) => i.visible !== false);

    if (financeItems.length > 0) {
      navGroups.push({ title: 'Finance & Expenses', items: financeItems });
    }

    const opsItems: NavItem[] = [
      {
        label: 'Operations Hub',
        href: '/operations',
        icon: Wrench,
        matchPrefix: true,
        visible: moduleAccess.operations,
      },
      {
        label: 'Approvals',
        href: '/approvals',
        icon: CheckSquare,
        visible: true,
      },
    ].filter((i) => i.visible !== false);

    if (opsItems.length > 0) {
      navGroups.push({ title: 'Facility & Staff', items: opsItems });
    }

    const adminItems: NavItem[] = [
      {
        label: 'Org Overview',
        href: '/org',
        icon: LayoutDashboard,
        visible: true,
      },
      {
        label: 'Members',
        href: '/org/members',
        icon: Users,
        visible: moduleAccess.members,
      },
      {
        label: 'Roles & Permissions',
        href: '/org/roles',
        icon: Shield,
        visible: moduleAccess.roles,
      },
      {
        label: 'Subscription & Usage',
        href: '/org/subscription',
        icon: CreditCard,
        visible: moduleAccess.subscription,
      },
      {
        label: 'Settings',
        href: '/org/settings',
        icon: Settings,
        visible: moduleAccess.settings,
      },
    ].filter((i) => i.visible !== false);

    if (adminItems.length > 0) {
      navGroups.push({ title: 'Organization', items: adminItems });
    }
  }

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

      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.title}
            </p>
            {group.items.map((item) => {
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
        ))}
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
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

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

          <div className="flex items-center gap-2">
            <NotificationBell />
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
              <DropdownMenuGroup>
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
              </DropdownMenuGroup>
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
          </div>
        </header>

        {isRootViewingOrg && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-950 lg:px-8">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              <span>
                Viewing as Root Owner:{' '}
                <strong className="font-semibold">
                  {tenantProfile?.name ?? selectedTenantId}
                </strong>
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 border-indigo-300 bg-white text-xs text-indigo-900 hover:bg-indigo-100"
              onClick={() => {
                exitRootOrganization();
                router.push('/platform/dashboard');
              }}
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back to Platform
            </Button>
          </div>
        )}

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
