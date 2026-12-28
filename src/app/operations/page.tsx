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
  Utensils,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  AssetItem,
  AttendanceStatus,
  ComplaintItem,
  ComplaintPriority,
  ComplaintStatus,
  GatePassItem,
  GatePassStatus,
  MealType,
  PropertyItem,
  ResidentItem,
  StaffEmployeeItem,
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

const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'CREATED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
  'REJECTED',
];

const PRIORITIES: ComplaintPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const GATE_PASS_STATUSES: GatePassStatus[] = [
  'APPROVED',
  'REJECTED',
  'EXITED',
  'RETURNED',
  'CANCELLED',
];
const MEALS: MealType[] = ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'];
const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'PRESENT',
  'ABSENT',
  'HALF_DAY',
  'LEAVE',
];

function OperationsContent() {
  const { selectedTenantId } = useAuth();
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [gatePasses, setGatePasses] = useState<GatePassItem[]>([]);
  const [employees, setEmployees] = useState<StaffEmployeeItem[]>([]);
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

  // Asset + Meter Reading
  const [assetOpen, setAssetOpen] = useState(false);
  const [astPropId, setAstPropId] = useState('');
  const [astCat, setAstCat] = useState('');
  const [astCode, setAstCode] = useState('');
  const [astName, setAstName] = useState('');
  const [astCost, setAstCost] = useState('');
  const [savingAst, setSavingAst] = useState(false);

  const [meterPropId, setMeterPropId] = useState('');
  const [meterId, setMeterId] = useState('');
  const [billingMonth, setBillingMonth] = useState(
    `${new Date().toISOString().slice(0, 7)}-01`,
  );
  const [prevReading, setPrevReading] = useState('');
  const [currReading, setCurrReading] = useState('');
  const [savingMeter, setSavingMeter] = useState(false);

  // Mess + Staff
  const [messPropId, setMessPropId] = useState('');
  const [menuDate, setMenuDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [meal, setMeal] = useState<MealType>('BREAKFAST');
  const [menuItems, setMenuItems] = useState('');
  const [savingMess, setSavingMess] = useState(false);

  const [empCode, setEmpCode] = useState('');
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empSalary, setEmpSalary] = useState('');
  const [savingEmp, setSavingEmp] = useState(false);

  const [attEmpId, setAttEmpId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('PRESENT');
  const [savingAtt, setSavingAtt] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      const qs =
        propertyFilter !== 'ALL'
          ? `?propertyId=${encodeURIComponent(propertyFilter)}`
          : '';
      const [props, resList, compList, assetList] = await Promise.all([
        apiRequest<PropertyItem[]>('/properties').catch(() => []),
        apiRequest<ResidentItem[]>('/residents').catch(() => []),
        apiRequest<ComplaintItem[]>(`/operations/complaints${qs}`).catch(
          () => [],
        ),
        apiRequest<AssetItem[]>(`/operations/assets${qs}`).catch(() => []),
      ]);
      setProperties(props);
      setResidents(resList);
      setComplaints(compList);
      setAssets(assetList);

      const firstProp = props[0]?.id ?? '';
      const firstRes = resList[0]?.id ?? '';
      if (firstProp) {
        setCompPropId((p) => p || firstProp);
        setGpPropId((p) => p || firstProp);
        setVisPropId((p) => p || firstProp);
        setAstPropId((p) => p || firstProp);
        setMeterPropId((p) => p || firstProp);
        setMessPropId((p) => p || firstProp);
      }
      if (firstRes) {
        setGpResId((r) => r || firstRes);
        setVisResId((r) => r || firstRes);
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
      const gp = await apiRequest<GatePassItem>('/operations/gate-passes', {
        method: 'POST',
        body: {
          propertyId: gpPropId,
          residentId: gpResId,
          reason: gpReason.trim(),
          exitAt: new Date(gpExitAt).toISOString(),
          expectedReturnAt: new Date(gpReturnAt).toISOString(),
        },
      });
      setGatePasses((prev) => [gp, ...prev]);
      toast.success('Gate pass requested');
      setGpReason('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create gate pass'));
    } finally {
      setSavingGp(false);
    }
  }

  async function handleGatePassStatus(id: string, status: GatePassStatus) {
    try {
      const updated = await apiRequest<GatePassItem>(
        `/operations/gate-passes/${id}/status`,
        {
          method: 'PATCH',
          body: { status },
        },
      );
      setGatePasses((prev) =>
        prev.map((g) => (g.id === id ? { ...g, status: updated.status } : g)),
      );
      toast.success(`Gate pass ${status}`);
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
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to log visitor'));
    } finally {
      setSavingVis(false);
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
      toast.success(`${meal} menu saved for ${menuDate}`);
      setMenuItems('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save mess menu'));
    } finally {
      setSavingMess(false);
    }
  }

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!empCode.trim() || !empName.trim()) return;
    setSavingEmp(true);
    try {
      const emp = await apiRequest<StaffEmployeeItem>(
        '/operations/staff/employees',
        {
          method: 'POST',
          body: {
            employeeCode: empCode.trim(),
            fullName: empName.trim(),
            phone: empPhone.trim() || undefined,
            monthlySalary: empSalary ? Number(empSalary) : undefined,
          },
        },
      );
      setEmployees((prev) => [emp, ...prev]);
      setAttEmpId(emp.id);
      toast.success(`Employee "${emp.full_name}" onboarded`);
      setEmpCode('');
      setEmpName('');
      setEmpPhone('');
      setEmpSalary('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to onboard employee'));
    } finally {
      setSavingEmp(false);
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Hub"
        description="Manage complaints, gate passes, visitors, assets, utilities, mess menus, and staff attendance."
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
            Gate Passes &amp; Visitors
          </TabsTrigger>
          <TabsTrigger value="assets">
            <Package className="mr-1.5 h-4 w-4" />
            Assets &amp; Utilities ({assets.length})
          </TabsTrigger>
          <TabsTrigger value="mess">
            <Utensils className="mr-1.5 h-4 w-4" />
            Mess &amp; Staff
          </TabsTrigger>
        </TabsList>

        {/* COMPLAINTS */}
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

        {/* GATE PASSES & VISITORS */}
        <TabsContent value="gate" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Request Gate Pass</CardTitle>
                <CardDescription>
                  Create a resident exit/return gate pass.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateGatePass} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Property</Label>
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
                    </div>
                    <div className="space-y-1.5">
                      <Label>Resident</Label>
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
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="gpReason">Reason</Label>
                    <Input
                      id="gpReason"
                      placeholder="Weekend home visit"
                      value={gpReason}
                      onChange={(e) => setGpReason(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="gpExit">Exit At</Label>
                      <Input
                        id="gpExit"
                        type="datetime-local"
                        value={gpExitAt}
                        onChange={(e) => setGpExitAt(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gpRet">Expected Return</Label>
                      <Input
                        id="gpRet"
                        type="datetime-local"
                        value={gpReturnAt}
                        onChange={(e) => setGpReturnAt(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" disabled={savingGp}>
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
                <CardDescription>
                  Record guest visits for a resident.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleLogVisitor} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Property</Label>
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
                    </div>
                    <div className="space-y-1.5">
                      <Label>Resident</Label>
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
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="visName">Visitor Name</Label>
                      <Input
                        id="visName"
                        placeholder="Suresh Kumar"
                        value={visName}
                        onChange={(e) => setVisName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="visPhone">Visitor Phone</Label>
                      <Input
                        id="visPhone"
                        placeholder="+919811114444"
                        value={visPhone}
                        onChange={(e) => setVisPhone(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="visPurpose">Purpose</Label>
                    <Input
                      id="visPurpose"
                      placeholder="Parent visit"
                      value={visPurpose}
                      onChange={(e) => setVisPurpose(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={savingVis}>
                    {savingVis && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Log Visitor
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {gatePasses.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Session Gate Passes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {gatePasses.map((gp) => (
                  <div
                    key={gp.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold">{gp.reason}</span>
                      <span className="ml-2 text-slate-500">
                        Exit: {formatDateTime(gp.exit_at)}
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
                        <SelectTrigger className="h-7 w-32 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {GATE_PASS_STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ASSETS & UTILITIES */}
        <TabsContent value="assets" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Assets</CardTitle>
                  <CardDescription>
                    Property &amp; room equipment inventory.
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
                    {assets.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="py-8 text-center text-sm text-slate-500"
                        >
                          No assets registered yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      assets.map((a) => (
                        <TableRow key={a.id}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {a.asset_code}
                          </TableCell>
                          <TableCell className="font-medium">
                            {a.name}
                          </TableCell>
                          <TableCell className="text-xs">
                            {a.category_name ?? '—'}
                          </TableCell>
                          <TableCell className="text-right">
                            {a.purchase_cost ? `₹${a.purchase_cost}` : '—'}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">
                  Utility Meter Reading
                </CardTitle>
                <CardDescription>
                  Record monthly electricity/water meter readings.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleMeterReading} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Property</Label>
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
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="meterUuid">Meter UUID</Label>
                    <Input
                      id="meterUuid"
                      className="font-mono text-xs"
                      placeholder="Utility meter UUID"
                      value={meterId}
                      onChange={(e) => setMeterId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="billMo">Billing Month</Label>
                    <Input
                      id="billMo"
                      type="date"
                      value={billingMonth}
                      onChange={(e) => setBillingMonth(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="prevR">Previous Reading</Label>
                      <Input
                        id="prevR"
                        type="number"
                        value={prevReading}
                        onChange={(e) => setPrevReading(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="currR">Current Reading</Label>
                      <Input
                        id="currR"
                        type="number"
                        value={currReading}
                        onChange={(e) => setCurrReading(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" disabled={savingMeter}>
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

        {/* MESS & STAFF */}
        <TabsContent value="mess" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Daily Mess Menu</CardTitle>
                <CardDescription>
                  Create or update meal items for a date.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleMessMenu} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Property</Label>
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
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="mDate">Date</Label>
                      <Input
                        id="mDate"
                        type="date"
                        value={menuDate}
                        onChange={(e) => setMenuDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Meal</Label>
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
                          {MEALS.map((m) => (
                            <SelectItem key={m} value={m}>
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="mItems">Menu Items</Label>
                    <Textarea
                      id="mItems"
                      rows={3}
                      placeholder="Poha, Chai, Boiled Egg"
                      value={menuItems}
                      onChange={(e) => setMenuItems(e.target.value)}
                      required
                    />
                  </div>
                  <Button type="submit" disabled={savingMess}>
                    {savingMess && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Menu
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Onboard Staff</CardTitle>
                <CardDescription>
                  Add cooks, guards, and housekeeping staff.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateEmployee} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="empCode">Employee Code</Label>
                    <Input
                      id="empCode"
                      placeholder="EMP-001"
                      value={empCode}
                      onChange={(e) => setEmpCode(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="empName">Full Name</Label>
                    <Input
                      id="empName"
                      placeholder="Ramesh Yadav"
                      value={empName}
                      onChange={(e) => setEmpName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="empPhone">Phone</Label>
                      <Input
                        id="empPhone"
                        placeholder="+919811115555"
                        value={empPhone}
                        onChange={(e) => setEmpPhone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="empSal">Monthly Salary</Label>
                      <Input
                        id="empSal"
                        type="number"
                        placeholder="18000"
                        value={empSalary}
                        onChange={(e) => setEmpSalary(e.target.value)}
                      />
                    </div>
                  </div>
                  <Button type="submit" disabled={savingEmp}>
                    {savingEmp && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Onboard Staff
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mark Attendance</CardTitle>
                <CardDescription>
                  Record daily attendance for staff employees.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAttendance} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="attEmp">Employee UUID</Label>
                    {employees.length > 0 ? (
                      <Select
                        value={attEmpId}
                        onValueChange={(v) => {
                          if (v) setAttEmpId(v);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select employee" />
                        </SelectTrigger>
                        <SelectContent>
                          {employees.map((emp) => (
                            <SelectItem key={emp.id} value={emp.id}>
                              {emp.full_name} ({emp.employee_code})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id="attEmp"
                        className="font-mono text-xs"
                        placeholder="Onboard staff or paste UUID"
                        value={attEmpId}
                        onChange={(e) => setAttEmpId(e.target.value)}
                        required
                      />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="attDate">Work Date</Label>
                    <Input
                      id="attDate"
                      type="date"
                      value={attDate}
                      onChange={(e) => setAttDate(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Status</Label>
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
                        {ATTENDANCE_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button type="submit" disabled={savingAtt}>
                    {savingAtt && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Mark Attendance
                  </Button>
                </form>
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
                <Label htmlFor="cCat">Category</Label>
                <Input
                  id="cCat"
                  placeholder="WIFI"
                  value={compCategory}
                  onChange={(e) => setCompCategory(e.target.value)}
                  required
                />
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
                    {PRIORITIES.map((p) => (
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
                  {COMPLAINT_STATUSES.map((s) => (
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
