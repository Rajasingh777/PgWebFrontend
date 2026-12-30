'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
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
    selectedPropertyId,
    setSelectedPropertyId,
    orgProperties,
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
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="text-sm text-slate-500">Loading workspace...</div>
      </div>
    );
  }

  const isPlatformRoute = pathname.startsWith('/platform');
  const navGroups: NavGroup[] = [];

  if (isPlatformRoute && isPlatformUser) {
    navGroups.push({
      title: 'Platform Root',
      items: [
        {
          label: 'Platform Dashboard',
          href: '/platform/dashboard',
          icon: LayoutDashboard,
        },
        {
          label: 'System Health',
          href: '/platform/health',
          icon: Activity,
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
  } else if (hasActiveOrgContext) {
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
        visible: moduleAccess.reports,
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
        visible: moduleAccess.approvals,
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
        label: 'Audit Logs',
        href: '/org/audit-logs',
        icon: FileText,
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
    ? 'Root Platform Owner'
    : isOrgOwner
      ? 'Organization Owner'
      : activeMembership
        ? 'Member (Scoped)'
        : 'No Organization';

  const isNavActive = (item: NavItem) => {
    if (item.href === '/platform/dashboard' && pathname === '/platform') {
      return true;
    }
    if (item.matchPrefix) {
      return pathname === item.href || pathname.startsWith(`${item.href}/`);
    }
    return pathname === item.href;
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="flex h-16 items-center gap-2.5 border-b border-slate-800/80 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white shadow-sm shadow-blue-500/30">
          <Building2 className="h-4 w-4" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold tracking-tight text-white">
            StaySphere
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            {isPlatformRoute ? 'Root Platform' : 'Organization Console'}
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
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
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150',
                    active
                      ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-600/30'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white',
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

      <div className="border-t border-slate-800/80 p-3">
        <div className="flex items-center gap-2 rounded-lg bg-slate-900/90 px-3 py-2 text-xs text-slate-300">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate font-medium">{authorityLabel}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="saas-canvas flex min-h-screen">
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-950 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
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

            {/* Organization Switcher & Property Filter in Topbar */}
            {!isPlatformRoute && hasActiveOrgContext && (
              <div className="hidden items-center gap-2 sm:flex">
                {memberships.length > 0 ? (
                  <Select
                    value={selectedTenantId ?? undefined}
                    onValueChange={(val) => {
                      if (val) void selectTenant(val);
                    }}
                  >
                    <SelectTrigger className="h-8 w-48 bg-slate-50 text-xs font-medium">
                      <SelectValue placeholder="Organization" />
                    </SelectTrigger>
                    <SelectContent>
                      {memberships.map((m, idx) => (
                        <SelectItem key={m.tenant_id} value={m.tenant_id}>
                          {m.tenant_id === selectedTenantId &&
                          tenantProfile?.name
                            ? tenantProfile.name
                            : `Organization #${idx + 1}`}
                          {m.is_owner ? ' (Owner)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  tenantProfile && (
                    <Badge variant="secondary" className="font-medium">
                      {tenantProfile.name}
                    </Badge>
                  )
                )}

                {orgProperties.length > 0 && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2 py-0.5">
                    <Home className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                    <Select
                      value={selectedPropertyId}
                      onValueChange={(val) => {
                        if (val) setSelectedPropertyId(val);
                      }}
                    >
                      <SelectTrigger className="h-7 w-48 border-0 bg-transparent px-1 text-xs font-semibold text-slate-900 shadow-none focus-visible:ring-0">
                        <SelectValue placeholder="All PGs" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">
                          All PGs (Organization)
                        </SelectItem>
                        {orgProperties.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            )}

            {isPlatformRoute && isPlatformUser && (
              <Badge className="bg-[#2563EB] text-white hover:bg-[#2563EB]">
                Root Platform Mode
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isPlatformUser && !isPlatformRoute && !isRootViewingOrg && (
              <Link
                href="/platform/dashboard"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Platform Console
              </Link>
            )}
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger
                className={buttonVariants({
                  variant: 'ghost',
                  className: 'flex items-center gap-2.5 px-2',
                })}
              >
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-[#2563EB] text-xs text-white">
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
                  className="text-rose-600 focus:text-rose-600"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {isRootViewingOrg && !isPlatformRoute && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-950 lg:px-8">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
              <span>
                Viewing as Root Owner:{' '}
                <strong className="font-semibold">
                  {tenantProfile?.name ?? 'Organization'}
                </strong>
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 border-blue-300 bg-white text-xs text-blue-900 hover:bg-blue-100"
              onClick={() => {
                exitRootOrganization();
                router.push('/platform/dashboard');
              }}
            >
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Exit to Platform
            </Button>
          </div>
        )}

        <main key={pathname} className="animate-page-enter flex-1 p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
          <div className="text-sm text-slate-500">Loading workspace...</div>
        </div>
      }
    >
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
