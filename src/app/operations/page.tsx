'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  DoorOpen,
  Package,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest } from '@/lib/api-client';
import type { PropertyItem, ResidentItem, StaffEmployeeItem } from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import { PageHeader } from '@/components/shared-ui';
import { AssetsTab } from '@/components/operations/assets-tab';
import { ComplaintsTab } from '@/components/operations/complaints-tab';
import { GatePassesTab } from '@/components/operations/gate-passes-tab';
import { HousekeepingLaundryTab } from '@/components/operations/housekeeping-laundry-tab';
import { MessKitchenTab } from '@/components/operations/mess-kitchen-tab';
import { StaffTab } from '@/components/operations/staff-tab';
import { UtilitiesTab } from '@/components/operations/utilities-tab';
import { VisitorsTab } from '@/components/operations/visitors-tab';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function OperationsContent() {
  const {
    selectedTenantId,
    selectedPropertyId,
    setSelectedPropertyId,
    isModuleEnabled,
  } = useAuth();

  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [employees, setEmployees] = useState<StaffEmployeeItem[]>([]);
  const [activeTab, setActiveTab] = useState<string>('complaints');

  const enabledTabs = useMemo(() => {
    const list: Array<{ key: string; label: string; icon: React.ReactNode }> = [];
    if (isModuleEnabled('complaints')) {
      list.push({
        key: 'complaints',
        label: 'Complaints',
        icon: <AlertCircle className="h-3.5 w-3.5" />,
      });
    }
    if (isModuleEnabled('gatePass')) {
      list.push({
        key: 'gate-passes',
        label: 'Gate Passes',
        icon: <ShieldCheck className="h-3.5 w-3.5" />,
      });
    }
    if (isModuleEnabled('visitors')) {
      list.push({
        key: 'visitors',
        label: 'Visitors',
        icon: <DoorOpen className="h-3.5 w-3.5" />,
      });
    }
    if (isModuleEnabled('assets')) {
      list.push({
        key: 'assets',
        label: 'Assets & Repairs',
        icon: <Package className="h-3.5 w-3.5" />,
      });
    }
    if (isModuleEnabled('utilities')) {
      list.push({
        key: 'utilities',
        label: 'Utilities',
        icon: <Zap className="h-3.5 w-3.5" />,
      });
    }
    if (isModuleEnabled('housekeeping') || isModuleEnabled('laundry')) {
      list.push({
        key: 'housekeeping-laundry',
        label: 'Housekeeping & Laundry',
        icon: <Sparkles className="h-3.5 w-3.5" />,
      });
    }
    if (isModuleEnabled('mess')) {
      list.push({
        key: 'mess-kitchen',
        label: 'Mess & Kitchen',
        icon: <Utensils className="h-3.5 w-3.5" />,
      });
    }
    if (isModuleEnabled('staff')) {
      list.push({
        key: 'staff',
        label: 'Staff & Leaves',
        icon: <Users className="h-3.5 w-3.5" />,
      });
    }
    return list;
  }, [isModuleEnabled]);

  const currentTab = useMemo(() => {
    if (enabledTabs.some((t) => t.key === activeTab)) return activeTab;
    return enabledTabs[0]?.key ?? '';
  }, [enabledTabs, activeTab]);

  const loadShared = useCallback(async () => {
    if (!selectedTenantId) return;
    const resQuery =
      selectedPropertyId !== 'ALL' ? `?propertyId=${selectedPropertyId}` : '';
    const [props, res, emps] = await Promise.all([
      apiRequest<PropertyItem[]>('/properties').catch(() => []),
      apiRequest<ResidentItem[]>(`/residents${resQuery}`).catch(() => []),
      apiRequest<StaffEmployeeItem[]>('/operations/staff/employees').catch(
        () => [],
      ),
    ]);
    setProperties(props);
    setResidents(res);
    setEmployees(emps);
  }, [selectedTenantId, selectedPropertyId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadShared();
    }, 0);
    return () => clearTimeout(id);
  }, [loadShared]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Hub"
        description="Manage complaints, gate passes, visitors, assets, utilities, housekeeping, mess, and staff."
        actions={
          <Select
            value={selectedPropertyId}
            onValueChange={(v) => {
              if (v) setSelectedPropertyId(v);
            }}
          >
            <SelectTrigger className="w-[220px] bg-white">
              <SelectValue placeholder="All Properties" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Properties</SelectItem>
              {properties.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {enabledTabs.length === 0 ? (
        <Card className="border-slate-200 bg-white">
          <CardContent className="py-12 text-center text-sm text-slate-500">
            No operational modules are enabled for this organization.
          </CardContent>
        </Card>
      ) : (
        <Tabs value={currentTab} onValueChange={setActiveTab} className="space-y-5">
          <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-slate-100 p-1">
            {enabledTabs.map((t) => (
              <TabsTrigger
                key={t.key}
                value={t.key}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium sm:text-sm"
              >
                {t.icon}
                <span>{t.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {isModuleEnabled('complaints') && (
            <TabsContent value="complaints">
              <ComplaintsTab
                selectedPropertyId={selectedPropertyId}
                properties={properties}
                residents={residents}
              />
            </TabsContent>
          )}

          {isModuleEnabled('gatePass') && (
            <TabsContent value="gate-passes">
              <GatePassesTab
                selectedPropertyId={selectedPropertyId}
                properties={properties}
                residents={residents}
              />
            </TabsContent>
          )}

          {isModuleEnabled('visitors') && (
            <TabsContent value="visitors">
              <VisitorsTab
                selectedPropertyId={selectedPropertyId}
                properties={properties}
                residents={residents}
              />
            </TabsContent>
          )}

          {isModuleEnabled('assets') && (
            <TabsContent value="assets">
              <AssetsTab
                selectedPropertyId={selectedPropertyId}
                properties={properties}
              />
            </TabsContent>
          )}

          {isModuleEnabled('utilities') && (
            <TabsContent value="utilities">
              <UtilitiesTab
                selectedPropertyId={selectedPropertyId}
                properties={properties}
              />
            </TabsContent>
          )}

          {(isModuleEnabled('housekeeping') || isModuleEnabled('laundry')) && (
            <TabsContent value="housekeeping-laundry">
              <HousekeepingLaundryTab
                selectedPropertyId={selectedPropertyId}
                properties={properties}
                residents={residents}
                employees={employees}
              />
            </TabsContent>
          )}

          {isModuleEnabled('mess') && (
            <TabsContent value="mess-kitchen">
              <MessKitchenTab
                selectedPropertyId={selectedPropertyId}
                properties={properties}
              />
            </TabsContent>
          )}

          {isModuleEnabled('staff') && (
            <TabsContent value="staff">
              <StaffTab
                employees={employees}
                onRefreshEmployees={loadShared}
              />
            </TabsContent>
          )}
        </Tabs>
      )}
    </div>
  );
}

export default function OperationsPage() {
  return (
    <OrgShell>
      <OperationsContent />
    </OrgShell>
  );
}
