'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertCircle,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  AssetCategoryItem,
  AssetItem,
  AssetRepairItem,
  AttendanceStatus,
  ComplaintItem,
  ComplaintPriority,
  ComplaintStatus,
  DesignationItem,
  GatePassItem,
  GatePassStatus,
  HousekeepingTaskItem,
  KitchenItem,
  LaundryRequestItem,
  LeaveRequestItem,
  MealType,
  MessMenuItem,
  PropertyItem,
  ResidentItem,
  StaffEmployeeItem,
  UtilityMeterItem,
  VisitorLogItem,
} from '@/types/api';
import { OrgShell } from '@/components/org-shell';
import {
  formatDateTime,
  PageHeader,
  StatusBadge,
} from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

function OperationsContent() {
  const { selectedTenantId } = useAuth();
  const { options } = useMetadata();

  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [gatePasses, setGatePasses] = useState<GatePassItem[]>([]);
  const [visitors, setVisitors] = useState<VisitorLogItem[]>([]);
  const [housekeeping, setHousekeeping] = useState<HousekeepingTaskItem[]>([]);
  const [laundry, setLaundry] = useState<LaundryRequestItem[]>([]);
  const [messMenus, setMessMenus] = useState<MessMenuItem[]>([]);
  const [kitchenItems, setKitchenItems] = useState<KitchenItem[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [assetCategories, setAssetCategories] = useState<AssetCategoryItem[]>(
    [],
  );
  const [assetRepairs, setAssetRepairs] = useState<AssetRepairItem[]>([]);
  const [meters, setMeters] = useState<UtilityMeterItem[]>([]);
  const [employees, setEmployees] = useState<StaffEmployeeItem[]>([]);
  const [designations, setDesignations] = useState<DesignationItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);

  const [propertyFilter, setPropertyFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  // Complaint Create + Update
  const [compOpen, setCompOpen] = useState(false);
  const [compPropId, setCompPropId] = useState('');
  const [compCategory, setCompCategory] = useState('WIFI');
  const [compTitle, setCompTitle] = useState('');
  const [compDesc, setCompDesc] = useState('');
  const [compPriority, setCompPriority] = useState<ComplaintPriority>('MEDIUM');
  const [savingComp, setSavingComp] = useState(false);

  const [compStatusTarget, setCompStatusTarget] =
    useState<ComplaintItem | null>(null);
  const [nextCompStatus, setNextCompStatus] =
    useState<ComplaintStatus>('IN_PROGRESS');
  const [compComment, setCompComment] = useState('');
  const [updatingComp, setUpdatingComp] = useState(false);

  // Gate Pass + Visitor
  const [gpPropId, setGpPropId] = useState('');
  const [gpResId, setGpResId] = useState('');
  const [gpReason, setGpReason] = useState('');
  const [gpExitAt, setGpExitAt] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [gpReturnAt, setGpReturnAt] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 16),
  );
  const [savingGp, setSavingGp] = useState(false);

  const [visPropId, setVisPropId] = useState('');
  const [visResId, setVisResId] = useState('');
  const [visName, setVisName] = useState('');
  const [visPhone, setVisPhone] = useState('');
  const [visPurpose, setVisPurpose] = useState('');
  const [savingVis, setSavingVis] = useState(false);

  // Housekeeping + Laundry
  const [hkPropId, setHkPropId] = useState('');
  const [hkTaskName, setHkTaskName] = useState('');
  const [hkScheduledAt, setHkScheduledAt] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [savingHk, setSavingHk] = useState(false);

  const [lndPropId, setLndPropId] = useState('');
  const [lndResId, setLndResId] = useState('');
  const [lndItemsText, setLndItemsText] = useState('');
  const [lndCharge, setLndCharge] = useState('');
  const [savingLnd, setSavingLnd] = useState(false);

  // Mess + Kitchen
  const [messPropId, setMessPropId] = useState('');
  const [menuDate, setMenuDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [meal, setMeal] = useState<MealType>('BREAKFAST');
  const [menuItems, setMenuItems] = useState('');
  const [savingMess, setSavingMess] = useState(false);

  const [kitPropId, setKitPropId] = useState('');
  const [kitName, setKitName] = useState('');
  const [kitUnit, setKitUnit] = useState('kg');
  const [savingKit, setSavingKit] = useState(false);

  const [txnPropId, setTxnPropId] = useState('');
  const [txnItemId, setTxnItemId] = useState('');
  const [txnType, setTxnType] = useState('PURCHASE');
  const [txnQty, setTxnQty] = useState('');
  const [txnCost, setTxnCost] = useState('');
  const [savingTxn, setSavingTxn] = useState(false);

  // Assets, Repairs & Utilities
  const [assetOpen, setAssetOpen] = useState(false);
  const [astPropId, setAstPropId] = useState('');
  const [astCat, setAstCat] = useState('');
  const [astCode, setAstCode] = useState('');
  const [astName, setAstName] = useState('');
  const [astCost, setAstCost] = useState('');
  const [savingAst, setSavingAst] = useState(false);

  const [repPropId, setRepPropId] = useState('');
  const [repAssetId, setRepAssetId] = useState('');
  const [repDesc, setRepDesc] = useState('');
  const [repEst, setRepEst] = useState('');
  const [savingRep, setSavingRep] = useState(false);

  const [mtrPropId, setMtrPropId] = useState('');
  const [mtrType, setMtrType] = useState('ELECTRICITY');
  const [mtrNum, setMtrNum] = useState('');
  const [mtrDate, setMtrDate] = useState(new Date().toISOString().slice(0, 10));
  const [savingMtr, setSavingMtr] = useState(false);

  const [ratePropId, setRatePropId] = useState('');
  const [rateMonth, setRateMonth] = useState(
    `${new Date().toISOString().slice(0, 7)}-01`,
  );
  const [ratePerUnit, setRatePerUnit] = useState('9.5');
  const [savingRate, setSavingRate] = useState(false);

  const [meterPropId, setMeterPropId] = useState('');
  const [meterId, setMeterId] = useState('');
  const [billingMonth, setBillingMonth] = useState(
    `${new Date().toISOString().slice(0, 7)}-01`,
  );
  const [prevReading, setPrevReading] = useState('');
  const [currReading, setCurrReading] = useState('');
  const [savingMeter, setSavingMeter] = useState(false);

  // Staff, Designations & Leaves
  const [empCode, setEmpCode] = useState('');
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empSalary, setEmpSalary] = useState('');
  const [savingEmp, setSavingEmp] = useState(false);

  const [desigName, setDesigName] = useState('');
  const [savingDesig, setSavingDesig] = useState(false);

  const [attEmpId, setAttEmpId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('PRESENT');
  const [savingAtt, setSavingAtt] = useState(false);

  const [lvEmpId, setLvEmpId] = useState('');
  const [lvFrom, setLvFrom] = useState(new Date().toISOString().slice(0, 10));
  const [lvTo, setLvTo] = useState(new Date().toISOString().slice(0, 10));
  const [lvReason, setLvReason] = useState('');
  const [savingLv, setSavingLv] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        propertyFilter !== 'ALL'
          ? `?propertyId=${encodeURIComponent(propertyFilter)}`
          : '';
      const [
        props,
        resList,
        compList,
        gpList,
        visList,
        hkList,
        lndList,
        menuList,
        kitList,
        assetList,
        catList,
        repList,
        mtrList,
        empList,
        desigList,
        lvList,
      ] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ResidentItem[]>('/residents').catch(() => []),
        apiRequest<ComplaintItem[]>(`/operations/complaints${qs}`).catch(
          () => [],
        ),
        apiRequest<GatePassItem[]>(`/operations/gate-passes${qs}`).catch(
          () => [],
        ),
        apiRequest<VisitorLogItem[]>(`/operations/visitors${qs}`).catch(
          () => [],
        ),
        apiRequest<HousekeepingTaskItem[]>(
          `/operations/housekeeping${qs}`,
        ).catch(() => []),
        apiRequest<LaundryRequestItem[]>(`/operations/laundry${qs}`).catch(
          () => [],
        ),
        apiRequest<MessMenuItem[]>(`/operations/mess/menus${qs}`).catch(
          () => [],
        ),
        apiRequest<KitchenItem[]>(`/operations/kitchen/items${qs}`).catch(
          () => [],
        ),
        apiRequest<AssetItem[]>(`/operations/assets${qs}`).catch(() => []),
        apiRequest<AssetCategoryItem[]>('/operations/assets/categories').catch(
          () => [],
        ),
        apiRequest<AssetRepairItem[]>(`/operations/assets/repairs${qs}`).catch(
          () => [],
        ),
        apiRequest<UtilityMeterItem[]>(
          `/operations/utilities/meters${qs}`,
        ).catch(() => []),
        apiRequest<StaffEmployeeItem[]>('/operations/staff/employees').catch(
          () => [],
        ),
        apiRequest<DesignationItem[]>('/designations').catch(() => []),
        apiRequest<LeaveRequestItem[]>('/operations/staff/leaves').catch(
          () => [],
        ),
      ]);

      setProperties(props);
      setResidents(resList);
      setComplaints(compList);
      setGatePasses(gpList);
      setVisitors(visList);
      setHousekeeping(hkList);
      setLaundry(lndList);
      setMessMenus(menuList);
      setKitchenItems(kitList);
      setAssets(assetList);
      setAssetCategories(catList);
      setAssetRepairs(repList);
      setMeters(mtrList);
      setEmployees(empList);
      setDesignations(desigList);
      setLeaves(lvList);

      const firstProp = props[0]?.id ?? '';
      const firstRes = resList[0]?.id ?? '';
      if (firstProp) {
        setCompPropId((p) => p || firstProp);
        setGpPropId((p) => p || firstProp);
        setVisPropId((p) => p || firstProp);
        setHkPropId((p) => p || firstProp);
        setLndPropId((p) => p || firstProp);
        setMessPropId((p) => p || firstProp);
        setKitPropId((p) => p || firstProp);
        setTxnPropId((p) => p || firstProp);
        setAstPropId((p) => p || firstProp);
        setRepPropId((p) => p || firstProp);
        setMtrPropId((p) => p || firstProp);
        setRatePropId((p) => p || firstProp);
        setMeterPropId((p) => p || firstProp);
      }
      if (firstRes) {
        setGpResId((r) => r || firstRes);
        setVisResId((r) => r || firstRes);
        setLndResId((r) => r || firstRes);
      }
      if (kitList[0]?.id) setTxnItemId((x) => x || kitList[0].id);
      if (assetList[0]?.id) setRepAssetId((x) => x || assetList[0].id);
      if (mtrList[0]?.id) setMeterId((x) => x || mtrList[0].id);
      if (empList[0]?.id) {
        setAttEmpId((x) => x || empList[0].id);
        setLvEmpId((x) => x || empList[0].id);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load operations data'));
    } finally {
      setLoading(false);
    }
  }, [selectedTenantId, propertyFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  // Handlers
  async function handleCreateComplaint(e: React.FormEvent) {
    e.preventDefault();
    if (!compPropId || !compCategory.trim() || !compTitle.trim()) return;
    setSavingComp(true);
    try {
      await apiRequest('/operations/complaints', {
        method: 'POST',
        body: {
          propertyId: compPropId,
          category: compCategory.trim(),
          title: compTitle.trim(),
          description: compDesc.trim() || undefined,
          priority: compPriority,
        },
      });
      toast.success('Complaint raised');
      setCompTitle('');
      setCompDesc('');
      setCompOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to raise complaint'));
    } finally {
      setSavingComp(false);
    }
  }

  async function handleUpdateComplaintStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!compStatusTarget || !compComment.trim()) return;
    setUpdatingComp(true);
    try {
      await apiRequest(
        `/operations/complaints/${compStatusTarget.id}/status`,
        {
          method: 'PATCH',
          body: { status: nextCompStatus, comment: compComment.trim() },
        },
      );
      toast.success(`Complaint updated to ${nextCompStatus}`);
      setCompStatusTarget(null);
      setCompComment('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update complaint'));
    } finally {
      setUpdatingComp(false);
    }
  }

  async function handleCreateGatePass(e: React.FormEvent) {
    e.preventDefault();
    if (!gpPropId || !gpResId || !gpReason.trim()) return;
    setSavingGp(true);
    try {
      await apiRequest('/operations/gate-passes', {
        method: 'POST',
        body: {
          propertyId: gpPropId,
          residentId: gpResId,
          reason: gpReason.trim(),
          exitAt: new Date(gpExitAt).toISOString(),
          expectedReturnAt: new Date(gpReturnAt).toISOString(),
        },
      });
      toast.success('Gate pass requested');
      setGpReason('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create gate pass'));
    } finally {
      setSavingGp(false);
    }
  }

  async function handleGatePassStatus(id: string, status: GatePassStatus) {
    try {
      await apiRequest(`/operations/gate-passes/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      toast.success(`Gate pass ${status}`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update gate pass'));
    }
  }

  async function handleLogVisitor(e: React.FormEvent) {
    e.preventDefault();
    if (!visPropId || !visResId || !visName.trim()) return;
    setSavingVis(true);
    try {
      await apiRequest('/operations/visitors/log', {
        method: 'POST',
        body: {
          propertyId: visPropId,
          residentId: visResId,
          visitorName: visName.trim(),
          visitorPhone: visPhone.trim() || undefined,
          purpose: visPurpose.trim() || undefined,
        },
      });
      toast.success(`Visitor "${visName}" logged`);
      setVisName('');
      setVisPhone('');
      setVisPurpose('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to log visitor'));
    } finally {
      setSavingVis(false);
    }
  }

  async function handleCreateHousekeeping(e: React.FormEvent) {
    e.preventDefault();
    if (!hkPropId || !hkTaskName.trim()) return;
    setSavingHk(true);
    try {
      await apiRequest('/operations/housekeeping', {
        method: 'POST',
        body: {
          propertyId: hkPropId,
          taskName: hkTaskName.trim(),
          scheduledAt: new Date(hkScheduledAt).toISOString(),
        },
      });
      toast.success('Housekeeping task scheduled');
      setHkTaskName('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to schedule housekeeping'));
    } finally {
      setSavingHk(false);
    }
  }

  async function handleCreateLaundry(e: React.FormEvent) {
    e.preventDefault();
    if (!lndPropId || !lndResId || !lndItemsText.trim()) return;
    setSavingLnd(true);
    try {
      const itemsList = lndItemsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await apiRequest('/operations/laundry', {
        method: 'POST',
        body: {
          propertyId: lndPropId,
          residentId: lndResId,
          items: itemsList,
          charge: lndCharge ? Number(lndCharge) : undefined,
        },
      });
      toast.success('Laundry request created');
      setLndItemsText('');
      setLndCharge('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create laundry request'));
    } finally {
      setSavingLnd(false);
    }
  }

  async function handleMessMenu(e: React.FormEvent) {
    e.preventDefault();
    if (!messPropId || !menuItems.trim()) return;
    setSavingMess(true);
    try {
      await apiRequest('/operations/mess/menus', {
        method: 'POST',
        body: {
          propertyId: messPropId,
          menuDate,
          meal,
          items: menuItems.trim(),
        },
      });
      toast.success(`${meal} menu saved`);
      setMenuItems('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save mess menu'));
    } finally {
      setSavingMess(false);
    }
  }

  async function handleCreateKitchenItem(e: React.FormEvent) {
    e.preventDefault();
    if (!kitPropId || !kitName.trim() || !kitUnit.trim()) return;
    setSavingKit(true);
    try {
      await apiRequest('/operations/kitchen/items', {
        method: 'POST',
        body: {
          propertyId: kitPropId,
          name: kitName.trim(),
          unit: kitUnit.trim(),
        },
      });
      toast.success(`Kitchen item "${kitName}" added`);
      setKitName('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add kitchen item'));
    } finally {
      setSavingKit(false);
    }
  }

  async function handleKitchenTxn(e: React.FormEvent) {
    e.preventDefault();
    if (!txnPropId || !txnItemId || !txnQty) return;
    setSavingTxn(true);
    try {
      await apiRequest('/operations/kitchen/transactions', {
        method: 'POST',
        body: {
          propertyId: txnPropId,
          itemId: txnItemId,
          txnType,
          quantity: Number(txnQty),
          unitCost: txnCost ? Number(txnCost) : undefined,
        },
      });
      toast.success(`Kitchen ${txnType} recorded`);
      setTxnQty('');
      setTxnCost('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record stock transaction'));
    } finally {
      setSavingTxn(false);
    }
  }

  async function handleCreateAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!astPropId || !astCat.trim() || !astCode.trim() || !astName.trim())
      return;
    setSavingAst(true);
    try {
      await apiRequest('/operations/assets', {
        method: 'POST',
        body: {
          propertyId: astPropId,
          categoryName: astCat.trim(),
          assetCode: astCode.trim(),
          name: astName.trim(),
          purchaseCost: astCost ? Number(astCost) : undefined,
        },
      });
      toast.success(`Asset "${astName}" registered`);
      setAstCat('');
      setAstCode('');
      setAstName('');
      setAstCost('');
      setAssetOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to register asset'));
    } finally {
      setSavingAst(false);
    }
  }

  async function handleCreateRepair(e: React.FormEvent) {
    e.preventDefault();
    if (!repPropId || !repAssetId || !repDesc.trim()) return;
    setSavingRep(true);
    try {
      await apiRequest('/operations/assets/repairs', {
        method: 'POST',
        body: {
          propertyId: repPropId,
          assetId: repAssetId,
          description: repDesc.trim(),
          estimate: repEst ? Number(repEst) : undefined,
        },
      });
      toast.success('Asset repair request created');
      setRepDesc('');
      setRepEst('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create repair request'));
    } finally {
      setSavingRep(false);
    }
  }

  async function handleRegisterMeter(e: React.FormEvent) {
    e.preventDefault();
    if (!mtrPropId || !mtrNum.trim()) return;
    setSavingMtr(true);
    try {
      await apiRequest('/operations/utilities/meters', {
        method: 'POST',
        body: {
          propertyId: mtrPropId,
          meterType: mtrType,
          meterNumber: mtrNum.trim(),
          installedOn: mtrDate,
        },
      });
      toast.success(`Meter "${mtrNum}" registered`);
      setMtrNum('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to register meter'));
    } finally {
      setSavingMtr(false);
    }
  }

  async function handleSaveRate(e: React.FormEvent) {
    e.preventDefault();
    if (!ratePropId || !ratePerUnit) return;
    setSavingRate(true);
    try {
      await apiRequest('/operations/utilities/rates', {
        method: 'POST',
        body: {
          propertyId: ratePropId,
          effectiveMonth: rateMonth,
          ratePerUnit: Number(ratePerUnit),
        },
      });
      toast.success(`Electricity rate ₹${ratePerUnit}/unit saved`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to set electricity rate'));
    } finally {
      setSavingRate(false);
    }
  }

  async function handleMeterReading(e: React.FormEvent) {
    e.preventDefault();
    if (!meterPropId || !meterId.trim()) return;
    setSavingMeter(true);
    try {
      await apiRequest('/operations/utilities/meter-readings', {
        method: 'POST',
        body: {
          propertyId: meterPropId,
          meterId: meterId.trim(),
          billingMonth,
          previousReading: Number(prevReading),
          currentReading: Number(currReading),
        },
      });
      toast.success('Meter reading recorded');
      setPrevReading('');
      setCurrReading('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to record meter reading'));
    } finally {
      setSavingMeter(false);
    }
  }

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!empCode.trim() || !empName.trim()) return;
    setSavingEmp(true);
    try {
      await apiRequest('/operations/staff/employees', {
        method: 'POST',
        body: {
          employeeCode: empCode.trim(),
          fullName: empName.trim(),
          phone: empPhone.trim() || undefined,
          monthlySalary: empSalary ? Number(empSalary) : undefined,
        },
      });
      toast.success(`Employee "${empName}" onboarded`);
      setEmpCode('');
      setEmpName('');
      setEmpPhone('');
      setEmpSalary('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to onboard employee'));
    } finally {
      setSavingEmp(false);
    }
  }

  async function handleCreateDesignation(e: React.FormEvent) {
    e.preventDefault();
    if (!desigName.trim()) return;
    setSavingDesig(true);
    try {
      await apiRequest('/designations', {
        method: 'POST',
        body: { name: desigName.trim() },
      });
      toast.success(`Designation "${desigName}" created`);
      setDesigName('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create designation'));
    } finally {
      setSavingDesig(false);
    }
  }

  async function handleAttendance(e: React.FormEvent) {
    e.preventDefault();
    if (!attEmpId.trim()) return;
    setSavingAtt(true);
    try {
      await apiRequest('/operations/staff/attendance', {
        method: 'POST',
        body: {
          employeeId: attEmpId.trim(),
          workDate: attDate,
          status: attStatus,
        },
      });
      toast.success(`Attendance marked: ${attStatus}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to mark attendance'));
    } finally {
      setSavingAtt(false);
    }
  }

  async function handleCreateLeave(e: React.FormEvent) {
    e.preventDefault();
    if (!lvEmpId) return;
    setSavingLv(true);
    try {
      await apiRequest('/operations/staff/leaves', {
        method: 'POST',
        body: {
          employeeId: lvEmpId,
          fromDate: lvFrom,
          toDate: lvTo,
          reason: lvReason.trim() || undefined,
        },
      });
      toast.success('Leave request submitted');
      setLvReason('');
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit leave request'));
    } finally {
      setSavingLv(false);
    }
  }

  const complaintCats =
    options.complaintCategories.length > 0
      ? options.complaintCategories
      : ['WIFI', 'ELECTRICITY', 'PLUMBING', 'OTHER'];
  const complaintPriorities =
    options.complaintPriorities.length > 0
      ? options.complaintPriorities
      : ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
  const complaintStatuses =
    options.complaintStatuses.length > 0
      ? options.complaintStatuses
      : ['CREATED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
  const gatePassStatuses =
    options.gatePassStatuses.length > 0
      ? options.gatePassStatuses
      : ['APPROVED', 'REJECTED', 'EXITED', 'RETURNED', 'CANCELLED'];
  const mealTypes =
    options.mealTypes.length > 0
      ? options.mealTypes
      : ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'];
  const stockTxnTypes =
    options.stockTxnTypes.length > 0
      ? options.stockTxnTypes
      : ['PURCHASE', 'CONSUMPTION', 'WASTAGE', 'ADJUSTMENT'];
  const meterTypes =
    options.meterTypes.length > 0 ? options.meterTypes : ['ELECTRICITY', 'WATER'];
  const attendanceStatuses =
    options.attendanceStatuses.length > 0
      ? options.attendanceStatuses
      : ['PRESENT', 'ABSENT', 'HALF_DAY', 'LEAVE'];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Hub"
        description="Complaints, gate passes, visitors, housekeeping, laundry, kitchen, assets, utilities, and staff."
        actions={
          <>
            <Select
              value={propertyFilter}
              onValueChange={(v) => {
                if (v) setPropertyFilter(v);
              }}
            >
              <SelectTrigger className="w-48 bg-white">
                <SelectValue placeholder="Filter property" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Properties</SelectItem>
                {properties.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </>
        }
      />

      <Tabs defaultValue="complaints" className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="complaints">
            <AlertCircle className="mr-1.5 h-4 w-4" />
            Complaints ({complaints.length})
          </TabsTrigger>
          <TabsTrigger value="gate">
            <ShieldCheck className="mr-1.5 h-4 w-4" />
            Gate &amp; Visitors ({gatePasses.length})
          </TabsTrigger>
          <TabsTrigger value="hk">
            <Sparkles className="mr-1.5 h-4 w-4" />
            Housekeeping &amp; Laundry
          </TabsTrigger>
          <TabsTrigger value="kitchen">
            <Utensils className="mr-1.5 h-4 w-4" />
            Kitchen &amp; Mess
          </TabsTrigger>
          <TabsTrigger value="assets">
            <Package className="mr-1.5 h-4 w-4" />
            Assets &amp; Utilities
          </TabsTrigger>
          <TabsTrigger value="staff">
            <Users className="mr-1.5 h-4 w-4" />
            Staff &amp; Leaves ({employees.length})
          </TabsTrigger>
        </TabsList>

        {/* 1. COMPLAINTS */}
        <TabsContent value="complaints" className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setCompOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Raise Complaint
            </Button>
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ) : complaints.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-10 text-center text-sm text-slate-500"
                      >
                        No complaints found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    complaints.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium text-slate-900">
                          {c.title}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{c.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{c.priority}</Badge>
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={c.status} />
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {formatDateTime(c.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setCompStatusTarget(c);
                              setNextCompStatus(c.status);
                              setCompComment('');
                            }}
                          >
                            Update Status
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. GATE PASSES & VISITORS */}
        <TabsContent value="gate" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Request Gate Pass</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateGatePass} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select
                      value={gpPropId}
                      onValueChange={(v) => {
                        if (v) setGpPropId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Property" />
                      </SelectTrigger>
                      <SelectContent>
                        {properties.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={gpResId}
                      onValueChange={(v) => {
                        if (v) setGpResId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Resident" />
                      </SelectTrigger>
                      <SelectContent>
                        {residents.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Input
                    placeholder="Reason (e.g. Weekend home visit)"
                    value={gpReason}
                    onChange={(e) => setGpReason(e.target.value)}
                    required
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      type="datetime-local"
                      value={gpExitAt}
                      onChange={(e) => setGpExitAt(e.target.value)}
                      required
                    />
                    <Input
                      type="datetime-local"
                      value={gpReturnAt}
                      onChange={(e) => setGpReturnAt(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingGp}>
                    {savingGp && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Request Gate Pass
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Log Visitor Entry</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleLogVisitor} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select
                      value={visPropId}
                      onValueChange={(v) => {
                        if (v) setVisPropId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Property" />
                      </SelectTrigger>
                      <SelectContent>
                        {properties.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={visResId}
                      onValueChange={(v) => {
                        if (v) setVisResId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Resident" />
                      </SelectTrigger>
                      <SelectContent>
                        {residents.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      placeholder="Visitor Name"
                      value={visName}
                      onChange={(e) => setVisName(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Phone (optional)"
                      value={visPhone}
                      onChange={(e) => setVisPhone(e.target.value)}
                    />
                  </div>
                  <Input
                    placeholder="Purpose (e.g. Parent visit)"
                    value={visPurpose}
                    onChange={(e) => setVisPurpose(e.target.value)}
                  />
                  <Button type="submit" size="sm" disabled={savingVis}>
                    {savingVis && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Log Visitor
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Gate Passes ({gatePasses.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {gatePasses.length === 0 ? (
                  <p className="text-xs text-slate-500">No gate passes yet.</p>
                ) : (
                  gatePasses.map((gp) => (
                    <div
                      key={gp.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold">{gp.reason}</span>
                        <span className="ml-2 text-slate-500">
                          {formatDateTime(gp.exit_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={gp.status} />
                        <Select
                          value={gp.status}
                          onValueChange={(v) => {
                            if (v)
                              void handleGatePassStatus(
                                gp.id,
                                v as GatePassStatus,
                              );
                          }}
                        >
                          <SelectTrigger className="h-7 w-28 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {gatePassStatuses.map((s) => (
                              <SelectItem key={s} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Visitor Logs ({visitors.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {visitors.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No visitor entries logged.
                  </p>
                ) : (
                  visitors.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold">
                          {v.visitor_name || v.name || 'Visitor'}
                        </span>
                        <span className="ml-2 text-slate-500">
                          {v.purpose ?? ''}
                        </span>
                      </div>
                      <span className="text-slate-400">
                        {formatDateTime(v.entry_at)}
                      </span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 3. HOUSEKEEPING & LAUNDRY */}
        <TabsContent value="hk" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Housekeeping ({housekeeping.length})
                </CardTitle>
                <CardDescription>
                  Schedule room &amp; common area cleaning tasks.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  onSubmit={handleCreateHousekeeping}
                  className="space-y-3"
                >
                  <Select
                    value={hkPropId}
                    onValueChange={(v) => {
                      if (v) setHkPropId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Property" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    placeholder="Task name (e.g. Deep clean Room 101)"
                    value={hkTaskName}
                    onChange={(e) => setHkTaskName(e.target.value)}
                    required
                  />
                  <Input
                    type="datetime-local"
                    value={hkScheduledAt}
                    onChange={(e) => setHkScheduledAt(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" disabled={savingHk}>
                    {savingHk && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Schedule Task
                  </Button>
                </form>

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  {housekeeping.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium">{t.task_name}</p>
                        <p className="text-slate-400">
                          {formatDateTime(t.scheduled_at)}
                        </p>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Laundry ({laundry.length})
                </CardTitle>
                <CardDescription>
                  Log resident laundry pickup &amp; charges.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleCreateLaundry} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Select
                      value={lndPropId}
                      onValueChange={(v) => {
                        if (v) setLndPropId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Property" />
                      </SelectTrigger>
                      <SelectContent>
                        {properties.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={lndResId}
                      onValueChange={(v) => {
                        if (v) setLndResId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Resident" />
                      </SelectTrigger>
                      <SelectContent>
                        {residents.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.full_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Input
                      className="sm:col-span-2"
                      placeholder="Items (comma-separated, e.g. Shirt, Jeans)"
                      value={lndItemsText}
                      onChange={(e) => setLndItemsText(e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      placeholder="Charge (₹)"
                      value={lndCharge}
                      onChange={(e) => setLndCharge(e.target.value)}
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingLnd}>
                    {savingLnd && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Create Request
                  </Button>
                </form>

                <div className="space-y-2 border-t border-slate-100 pt-3">
                  {laundry.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium">
                          {l.resident_name || l.resident_id.slice(0, 8)}
                        </p>
                        <p className="text-slate-500">
                          {l.charge ? `₹${l.charge}` : 'No charge'}
                        </p>
                      </div>
                      <StatusBadge status={l.status} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 4. KITCHEN & MESS */}
        <TabsContent value="kitchen" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Mess Menus ({messMenus.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <form onSubmit={handleMessMenu} className="space-y-3">
                  <Select
                    value={messPropId}
                    onValueChange={(v) => {
                      if (v) setMessPropId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Property" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      type="date"
                      value={menuDate}
                      onChange={(e) => setMenuDate(e.target.value)}
                      required
                    />
                    <Select
                      value={meal}
                      onValueChange={(v) => {
                        if (v) setMeal(v as MealType);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {mealTypes.map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Textarea
                    rows={2}
                    placeholder="Poha, Chai, Boiled Egg"
                    value={menuItems}
                    onChange={(e) => setMenuItems(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" disabled={savingMess}>
                    {savingMess && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Menu
                  </Button>
                </form>

                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  {messMenus.slice(0, 5).map((m) => (
                    <div
                      key={m.id}
                      className="rounded border border-slate-200 p-2 text-xs"
                    >
                      <span className="font-semibold">
                        {m.menu_date?.slice(0, 10)} • {m.meal}
                      </span>
                      <p className="text-slate-600">{m.items}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Kitchen Items ({kitchenItems.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <form onSubmit={handleCreateKitchenItem} className="space-y-3">
                  <Select
                    value={kitPropId}
                    onValueChange={(v) => {
                      if (v) setKitPropId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Property" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      className="sm:col-span-2"
                      placeholder="Basmati Rice"
                      value={kitName}
                      onChange={(e) => setKitName(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="kg"
                      value={kitUnit}
                      onChange={(e) => setKitUnit(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingKit}>
                    {savingKit && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Add Item
                  </Button>
                </form>

                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  {kitchenItems.map((ki) => (
                    <div
                      key={ki.id}
                      className="flex items-center justify-between rounded border border-slate-200 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-medium">{ki.name}</span>
                      <span className="font-mono text-slate-600">
                        {ki.current_stock ?? ki.balance ?? 0} {ki.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Stock Transaction</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleKitchenTxn} className="space-y-3">
                  <Select
                    value={txnPropId}
                    onValueChange={(v) => {
                      if (v) setTxnPropId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Property" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={txnItemId}
                    onValueChange={(v) => {
                      if (v) setTxnItemId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Kitchen Item" />
                    </SelectTrigger>
                    <SelectContent>
                      {kitchenItems.map((ki) => (
                        <SelectItem key={ki.id} value={ki.id}>
                          {ki.name} ({ki.unit})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={txnType}
                    onValueChange={(v) => {
                      if (v) setTxnType(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {stockTxnTypes.map((st) => (
                        <SelectItem key={st} value={st}>
                          {st}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      type="number"
                      placeholder="Qty (+ / -)"
                      value={txnQty}
                      onChange={(e) => setTxnQty(e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      placeholder="Unit Cost (₹)"
                      value={txnCost}
                      onChange={(e) => setTxnCost(e.target.value)}
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingTxn}>
                    {savingTxn && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Record Stock
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 5. ASSETS, REPAIRS & UTILITIES */}
        <TabsContent value="assets" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">
                    Assets ({assets.length})
                  </CardTitle>
                  <CardDescription>
                    Categories: {assetCategories.map((c) => c.name).join(', ') || '—'}
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => setAssetOpen(true)}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Asset
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assets.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {a.asset_code}
                        </TableCell>
                        <TableCell className="font-medium">{a.name}</TableCell>
                        <TableCell className="text-xs">
                          {a.category_name ?? '—'}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {a.purchase_cost ? `₹${a.purchase_cost}` : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Asset Repairs ({assetRepairs.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleCreateRepair} className="space-y-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Select
                      value={repPropId}
                      onValueChange={(v) => {
                        if (v) setRepPropId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Property" />
                      </SelectTrigger>
                      <SelectContent>
                        {properties.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={repAssetId}
                      onValueChange={(v) => {
                        if (v) setRepAssetId(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Asset" />
                      </SelectTrigger>
                      <SelectContent>
                        {assets.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.asset_code} - {a.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <Input
                      className="sm:col-span-2"
                      placeholder="Repair description"
                      value={repDesc}
                      onChange={(e) => setRepDesc(e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      placeholder="Estimate (₹)"
                      value={repEst}
                      onChange={(e) => setRepEst(e.target.value)}
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingRep}>
                    {savingRep && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Log Repair
                  </Button>
                </form>

                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  {assetRepairs.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
                    >
                      <span>{r.description}</span>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Utility Meters ({meters.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <form onSubmit={handleRegisterMeter} className="space-y-3">
                  <Select
                    value={mtrPropId}
                    onValueChange={(v) => {
                      if (v) setMtrPropId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Property" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={mtrType}
                    onValueChange={(v) => {
                      if (v) setMtrType(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {meterTypes.map((mt) => (
                        <SelectItem key={mt} value={mt}>
                          {mt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      placeholder="MTR-101-A"
                      value={mtrNum}
                      onChange={(e) => setMtrNum(e.target.value)}
                      required
                    />
                    <Input
                      type="date"
                      value={mtrDate}
                      onChange={(e) => setMtrDate(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingMtr}>
                    {savingMtr && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Register Meter
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Electricity Rate / Unit
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveRate} className="space-y-3">
                  <Select
                    value={ratePropId}
                    onValueChange={(v) => {
                      if (v) setRatePropId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Property" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="date"
                    value={rateMonth}
                    onChange={(e) => setRateMonth(e.target.value)}
                    required
                  />
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="Rate per unit (₹)"
                    value={ratePerUnit}
                    onChange={(e) => setRatePerUnit(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" disabled={savingRate}>
                    {savingRate && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Rate
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Record Reading</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleMeterReading} className="space-y-3">
                  <Select
                    value={meterPropId}
                    onValueChange={(v) => {
                      if (v) setMeterPropId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Property" />
                    </SelectTrigger>
                    <SelectContent>
                      {properties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={meterId}
                    onValueChange={(v) => {
                      if (v) setMeterId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Meter" />
                    </SelectTrigger>
                    <SelectContent>
                      {meters.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.meter_number} ({m.meter_type})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="date"
                    value={billingMonth}
                    onChange={(e) => setBillingMonth(e.target.value)}
                    required
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      type="number"
                      placeholder="Previous"
                      value={prevReading}
                      onChange={(e) => setPrevReading(e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      placeholder="Current"
                      value={currReading}
                      onChange={(e) => setCurrReading(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingMeter}>
                    {savingMeter && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Record Reading
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 6. STAFF, DESIGNATIONS & LEAVES */}
        <TabsContent value="staff" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Onboard Staff</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateEmployee} className="space-y-3">
                  <Input
                    placeholder="Code (EMP-001)"
                    value={empCode}
                    onChange={(e) => setEmpCode(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="Full Name"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="Phone"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                  />
                  <Input
                    type="number"
                    placeholder="Monthly Salary (₹)"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(e.target.value)}
                  />
                  <Button type="submit" size="sm" disabled={savingEmp}>
                    {savingEmp && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Onboard
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Designations ({designations.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <form onSubmit={handleCreateDesignation} className="flex gap-2">
                  <Input
                    placeholder="e.g. Warden, Chef"
                    value={desigName}
                    onChange={(e) => setDesigName(e.target.value)}
                    required
                  />
                  <Button type="submit" size="sm" disabled={savingDesig}>
                    {savingDesig ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </Button>
                </form>
                <div className="flex flex-wrap gap-1.5">
                  {designations.map((d) => (
                    <Badge key={d.id} variant="secondary">
                      {d.name}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mark Attendance</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAttendance} className="space-y-3">
                  <Select
                    value={attEmpId}
                    onValueChange={(v) => {
                      if (v) setAttEmpId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.full_name} ({emp.employee_code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    required
                  />
                  <Select
                    value={attStatus}
                    onValueChange={(v) => {
                      if (v) setAttStatus(v as AttendanceStatus);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {attendanceStatuses.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="submit" size="sm" disabled={savingAtt}>
                    {savingAtt && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Mark Attendance
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Leave Requests ({leaves.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <form onSubmit={handleCreateLeave} className="space-y-2.5">
                  <Select
                    value={lvEmpId}
                    onValueChange={(v) => {
                      if (v) setLvEmpId(v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="date"
                      value={lvFrom}
                      onChange={(e) => setLvFrom(e.target.value)}
                      required
                    />
                    <Input
                      type="date"
                      value={lvTo}
                      onChange={(e) => setLvTo(e.target.value)}
                      required
                    />
                  </div>
                  <Input
                    placeholder="Reason"
                    value={lvReason}
                    onChange={(e) => setLvReason(e.target.value)}
                  />
                  <Button type="submit" size="sm" disabled={savingLv}>
                    {savingLv && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Submit Leave
                  </Button>
                </form>

                <div className="space-y-1.5 border-t border-slate-100 pt-2">
                  {leaves.slice(0, 4).map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded border border-slate-200 px-2.5 py-1.5 text-xs"
                    >
                      <span>
                        {l.full_name || l.employee_id.slice(0, 6)}:{' '}
                        {l.from_date?.slice(0, 10)}
                      </span>
                      <StatusBadge status={l.status} />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Raise Complaint Dialog */}
      <Dialog open={compOpen} onOpenChange={setCompOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Raise Complaint</DialogTitle>
            <DialogDescription>
              Log a maintenance or facility issue.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateComplaint} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={compPropId}
                onValueChange={(v) => {
                  if (v) setCompPropId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Property" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={compCategory}
                  onValueChange={(v) => {
                    if (v) setCompCategory(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {complaintCats.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select
                  value={compPriority}
                  onValueChange={(v) => {
                    if (v) setCompPriority(v as ComplaintPriority);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {complaintPriorities.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cTitle">Title</Label>
              <Input
                id="cTitle"
                placeholder="Slow Wi-Fi on 2nd floor"
                value={compTitle}
                onChange={(e) => setCompTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cDesc">Description (optional)</Label>
              <Textarea
                id="cDesc"
                rows={3}
                value={compDesc}
                onChange={(e) => setCompDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingComp}>
                {savingComp && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Complaint Status Dialog */}
      <Dialog
        open={Boolean(compStatusTarget)}
        onOpenChange={(o) => {
          if (!o) setCompStatusTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Complaint Status</DialogTitle>
            <DialogDescription>{compStatusTarget?.title}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateComplaintStatus} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={nextCompStatus}
                onValueChange={(v) => {
                  if (v) setNextCompStatus(v as ComplaintStatus);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {complaintStatuses.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cComment">Audit Comment (Mandatory)</Label>
              <Textarea
                id="cComment"
                placeholder="Technician dispatched"
                value={compComment}
                onChange={(e) => setCompComment(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCompStatusTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updatingComp}>
                {updatingComp && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Register Asset Dialog */}
      <Dialog open={assetOpen} onOpenChange={setAssetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Register Asset</DialogTitle>
            <DialogDescription>
              Add an appliance or furniture item to property inventory.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAsset} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Property</Label>
              <Select
                value={astPropId}
                onValueChange={(v) => {
                  if (v) setAstPropId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Property" />
                </SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="aCat">Category</Label>
                <Input
                  id="aCat"
                  placeholder="Air Conditioner"
                  value={astCat}
                  onChange={(e) => setAstCat(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="aCode">Asset Code</Label>
                <Input
                  id="aCode"
                  placeholder="AST-AC-001"
                  value={astCode}
                  onChange={(e) => setAstCode(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="aName">Asset Name</Label>
                <Input
                  id="aName"
                  placeholder="Daikin 1.5T Split AC"
                  value={astName}
                  onChange={(e) => setAstName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="aCost">Purchase Cost (₹)</Label>
                <Input
                  id="aCost"
                  type="number"
                  placeholder="38000"
                  value={astCost}
                  onChange={(e) => setAstCost(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssetOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingAst}>
                {savingAst && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Register Asset
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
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
