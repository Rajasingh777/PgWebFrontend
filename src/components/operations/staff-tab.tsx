'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  CalendarCheck,
  CalendarOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useMetadata } from '@/contexts/metadata-context';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  AttendanceStatus,
  DesignationItem,
  LeaveRequestItem,
  StaffAttendanceItem,
  StaffEmployeeItem,
  TenantMember,
} from '@/types/api';
import { formatCurrency, StatusBadge } from '@/components/shared-ui';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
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

interface StaffTabProps {
  employees: StaffEmployeeItem[];
  onRefreshEmployees: () => Promise<void>;
}

export function StaffTab({ employees, onRefreshEmployees }: StaffTabProps) {
  const { options } = useMetadata();
  const [workDate, setWorkDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [attendance, setAttendance] = useState<StaffAttendanceItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);
  const [designations, setDesignations] = useState<DesignationItem[]>([]);
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingLeaveId, setActingLeaveId] = useState<string | null>(null);

  // Add Employee
  const [empOpen, setEmpOpen] = useState(false);
  const [empCode, setEmpCode] = useState('');
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empSalary, setEmpSalary] = useState('');
  const [empDesignationId, setEmpDesignationId] = useState('NONE');
  const [empMembershipId, setEmpMembershipId] = useState('NONE');
  const [empJoinedOn, setEmpJoinedOn] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [savingEmp, setSavingEmp] = useState(false);

  // Edit Employee
  const [editEmpTarget, setEditEmpTarget] =
    useState<StaffEmployeeItem | null>(null);
  const [editEmpName, setEditEmpName] = useState('');
  const [editEmpPhone, setEditEmpPhone] = useState('');
  const [editEmpSalary, setEditEmpSalary] = useState('');
  const [editEmpStatus, setEditEmpStatus] = useState('ACTIVE');
  const [savingEditEmp, setSavingEditEmp] = useState(false);

  // Mark Attendance
  const [attOpen, setAttOpen] = useState(false);
  const [attEmpId, setAttEmpId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('PRESENT');
  const [savingAtt, setSavingAtt] = useState(false);

  // Request Leave
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [lvEmpId, setLvEmpId] = useState('');
  const [lvFrom, setLvFrom] = useState(new Date().toISOString().slice(0, 10));
  const [lvTo, setLvTo] = useState(new Date().toISOString().slice(0, 10));
  const [lvReason, setLvReason] = useState('');
  const [savingLeave, setSavingLeave] = useState(false);

  const employeeMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of employees) map.set(e.id, `${e.full_name} (${e.employee_code})`);
    return map;
  }, [employees]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [att, lv, desigs, mems] = await Promise.all([
        apiRequest<StaffAttendanceItem[]>(
          `/operations/staff/attendance?workDate=${workDate}`,
        ).catch(() => []),
        apiRequest<LeaveRequestItem[]>('/operations/staff/leaves'),
        apiRequest<DesignationItem[]>('/designations').catch(() => []),
        apiRequest<TenantMember[]>('/tenant/members').catch(() => []),
      ]);
      setAttendance(att);
      setLeaves(lv);
      setDesignations(desigs);
      setMembers(mems);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load staff data'));
    } finally {
      setLoading(false);
    }
  }, [workDate]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!empCode.trim() || !empName.trim()) {
      toast.error('Employee code and full name are required.');
      return;
    }
    setSavingEmp(true);
    try {
      await apiRequest('/operations/staff/employees', {
        method: 'POST',
        body: {
          employeeCode: empCode.trim(),
          fullName: empName.trim(),
          phone: empPhone.trim() || undefined,
          monthlySalary: empSalary ? Number(empSalary) : undefined,
          designationId:
            empDesignationId === 'NONE' ? undefined : empDesignationId,
          membershipId:
            empMembershipId === 'NONE' ? undefined : empMembershipId,
          joinedOn: empJoinedOn || undefined,
        },
      });
      toast.success('Employee added');
      setEmpCode('');
      setEmpName('');
      setEmpPhone('');
      setEmpSalary('');
      setEmpDesignationId('NONE');
      setEmpMembershipId('NONE');
      setEmpOpen(false);
      await onRefreshEmployees();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to add employee'));
    } finally {
      setSavingEmp(false);
    }
  }

  async function handleEditEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!editEmpTarget || !editEmpName.trim()) return;
    setSavingEditEmp(true);
    try {
      await apiRequest(`/operations/staff/employees/${editEmpTarget.id}`, {
        method: 'PATCH',
        body: {
          fullName: editEmpName.trim(),
          phone: editEmpPhone.trim() || undefined,
          monthlySalary: editEmpSalary ? Number(editEmpSalary) : undefined,
          status: editEmpStatus,
        },
      });
      toast.success(`Employee "${editEmpName.trim()}" updated`);
      setEditEmpTarget(null);
      await onRefreshEmployees();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update employee'));
    } finally {
      setSavingEditEmp(false);
    }
  }

  async function handleMarkAttendance(e: React.FormEvent) {
    e.preventDefault();
    if (!attEmpId || !attDate) {
      toast.error('Employee and work date are required.');
      return;
    }
    setSavingAtt(true);
    try {
      await apiRequest('/operations/staff/attendance', {
        method: 'POST',
        body: {
          employeeId: attEmpId,
          workDate: attDate,
          status: attStatus,
        },
      });
      toast.success('Attendance marked');
      setAttOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to mark attendance'));
    } finally {
      setSavingAtt(false);
    }
  }

  async function handleCreateLeave(e: React.FormEvent) {
    e.preventDefault();
    if (!lvEmpId || !lvFrom || !lvTo) {
      toast.error('Employee, from date, and to date are required.');
      return;
    }
    setSavingLeave(true);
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
      setLeaveOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to submit leave request'));
    } finally {
      setSavingLeave(false);
    }
  }

  async function handleLeaveDecision(id: string, status: 'APPROVED' | 'REJECTED') {
    setActingLeaveId(id);
    try {
      await apiRequest(`/operations/staff/leaves/${id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      toast.success(`Leave ${status.toLowerCase()}`);
      await loadData();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update leave status'));
    } finally {
      setActingLeaveId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="attWorkDate" className="text-xs text-slate-600">
            Attendance Date:
          </Label>
          <Input
            id="attWorkDate"
            type="date"
            className="w-40 bg-white"
            value={workDate}
            onChange={(e) => setWorkDate(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (!attEmpId && employees[0]?.id) setAttEmpId(employees[0].id);
              setAttOpen(true);
            }}
          >
            <CalendarCheck className="mr-1.5 h-4 w-4" />
            Mark Attendance
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (!lvEmpId && employees[0]?.id) setLvEmpId(employees[0].id);
              setLeaveOpen(true);
            }}
          >
            <CalendarOff className="mr-1.5 h-4 w-4" />
            Apply Leave
          </Button>
          <Button size="sm" onClick={() => setEmpOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Employee
          </Button>
        </div>
      </div>

      {/* Employees & Attendance */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 py-3">
            <CardTitle className="text-base font-semibold text-slate-900">
              Staff Employees ({employees.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead>Code</TableHead>
                  <TableHead>Full Name</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="text-right">Salary</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No employees added.
                    </TableCell>
                  </TableRow>
                ) : (
                  employees.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {e.employee_code}
                      </TableCell>
                      <TableCell className="font-medium text-slate-900">
                        {e.full_name}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {e.designation_name || '—'}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {e.phone || '—'}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm text-slate-800">
                        {e.monthly_salary != null
                          ? formatCurrency(e.monthly_salary)
                          : '—'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8"
                          title="Edit Employee"
                          onClick={() => {
                            setEditEmpTarget(e);
                            setEditEmpName(e.full_name);
                            setEditEmpPhone(e.phone ?? '');
                            setEditEmpSalary(
                              e.monthly_salary != null
                                ? String(e.monthly_salary)
                                : '',
                            );
                            setEditEmpStatus('ACTIVE');
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 py-3">
            <CardTitle className="text-base font-semibold text-slate-900">
              Attendance ({workDate})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/70">
                  <TableHead>Employee</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ) : attendance.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No attendance marked for {workDate}.
                    </TableCell>
                  </TableRow>
                ) : (
                  attendance.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium text-slate-900">
                        {a.full_name ||
                          employeeMap.get(a.employee_id) ||
                          'Employee'}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {a.work_date?.slice(0, 10)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={a.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Leaves Table */}
      <Card className="overflow-hidden border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 py-3">
          <CardTitle className="text-base font-semibold text-slate-900">
            Leave Requests ({leaves.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70">
                <TableHead>Employee</TableHead>
                <TableHead>From Date</TableHead>
                <TableHead>To Date</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-8 w-full" />
                  </TableCell>
                </TableRow>
              ) : leaves.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No leave requests found.
                  </TableCell>
                </TableRow>
              ) : (
                leaves.map((lv) => (
                  <TableRow key={lv.id}>
                    <TableCell className="font-medium text-slate-900">
                      {lv.full_name ||
                        employeeMap.get(lv.employee_id) ||
                        'Employee'}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">
                      {lv.from_date?.slice(0, 10)}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">
                      {lv.to_date?.slice(0, 10)}
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {lv.reason || '—'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={lv.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {(lv.status === 'PENDING' || lv.status === 'REQUESTED') && (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={actingLeaveId === lv.id}
                            onClick={() =>
                              void handleLeaveDecision(lv.id, 'APPROVED')
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={actingLeaveId === lv.id}
                            onClick={() =>
                              void handleLeaveDecision(lv.id, 'REJECTED')
                            }
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Employee Modal */}
      <Dialog open={empOpen} onOpenChange={setEmpOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Staff Employee</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateEmployee} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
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
                  placeholder="Ramesh Kumar"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="empPhone">Phone (optional)</Label>
              <Input
                id="empPhone"
                placeholder="+919876543210"
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="empSalary">Monthly Salary (₹)</Label>
                <Input
                  id="empSalary"
                  type="number"
                  min={0}
                  placeholder="18000"
                  value={empSalary}
                  onChange={(e) => setEmpSalary(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="empJoined">Joined On</Label>
                <Input
                  id="empJoined"
                  type="date"
                  value={empJoinedOn}
                  onChange={(e) => setEmpJoinedOn(e.target.value)}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Designation (optional)</Label>
                <Select
                  value={empDesignationId}
                  onValueChange={(v) => {
                    if (v) setEmpDesignationId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">None</SelectItem>
                    {designations.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Org Member Link (optional)</Label>
                <Select
                  value={empMembershipId}
                  onValueChange={(v) => {
                    if (v) setEmpMembershipId(v);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Not linked</SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.membership_id} value={m.membership_id}>
                        {m.full_name || m.email || 'Member'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEmpOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEmp}>
                {savingEmp && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Add Employee
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mark Attendance Modal */}
      <Dialog open={attOpen} onOpenChange={setAttOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mark Staff Attendance</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleMarkAttendance} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Employee</Label>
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
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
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
                    {options.attendanceStatuses.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAttOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingAtt}>
                {savingAtt && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Attendance
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Apply Leave Modal */}
      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Submit Staff Leave Request</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateLeave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Employee</Label>
              <Select
                value={lvEmpId}
                onValueChange={(v) => {
                  if (v) setLvEmpId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.full_name} ({e.employee_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lvFrom">From Date</Label>
                <Input
                  id="lvFrom"
                  type="date"
                  value={lvFrom}
                  onChange={(e) => setLvFrom(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lvTo">To Date</Label>
                <Input
                  id="lvTo"
                  type="date"
                  value={lvTo}
                  onChange={(e) => setLvTo(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lvReason">Reason (optional)</Label>
              <Input
                id="lvReason"
                placeholder="Family function"
                value={lvReason}
                onChange={(e) => setLvReason(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setLeaveOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingLeave}>
                {savingLeave && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Submit Leave
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Employee Modal */}
      <Dialog
        open={Boolean(editEmpTarget)}
        onOpenChange={(o) => {
          if (!o) setEditEmpTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Edit Employee — {editEmpTarget?.employee_code}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditEmployee} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="eeName">Full Name</Label>
              <Input
                id="eeName"
                value={editEmpName}
                onChange={(e) => setEditEmpName(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="eePhone">Phone</Label>
                <Input
                  id="eePhone"
                  value={editEmpPhone}
                  onChange={(e) => setEditEmpPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="eeSalary">Monthly Salary (₹)</Label>
                <Input
                  id="eeSalary"
                  type="number"
                  min={0}
                  value={editEmpSalary}
                  onChange={(e) => setEditEmpSalary(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={editEmpStatus}
                onValueChange={(v) => {
                  if (v) setEditEmpStatus(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                  <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditEmpTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEditEmp}>
                {savingEditEmp && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
