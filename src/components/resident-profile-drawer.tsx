'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, FileText, Loader2, Plus, ShieldCheck } from 'lucide-react';
import { apiRequest, getErrorMessage } from '@/lib/api-client';
import type {
  AttachmentItem,
  ResidentAgreementItem,
  ResidentDocumentItem,
  ResidentItem,
} from '@/types/api';
import { formatDateTime, StatusBadge } from '@/components/shared-ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface ResidentStatusHistoryItem {
  id?: string;
  old_status?: string | null;
  new_status?: string;
  status?: string;
  reason?: string | null;
  created_at?: string;
}

interface ResidentDetailResponse extends ResidentItem {
  status_history?: ResidentStatusHistoryItem[];
}

export function ResidentProfileDrawer({
  resident,
  onClose,
}: {
  resident: ResidentItem | null;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<ResidentDetailResponse | null>(null);
  const [docs, setDocs] = useState<ResidentDocumentItem[]>([]);
  const [agreements, setAgreements] = useState<ResidentAgreementItem[]>([]);
  const [loading, setLoading] = useState(false);

  // KYC upload form
  const [docType, setDocType] = useState('AADHAAR');
  const [maskedNumber, setMaskedNumber] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [savingDoc, setSavingDoc] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Agreement form
  const [agStartDate, setAgStartDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [agEndDate, setAgEndDate] = useState('');
  const [agFile, setAgFile] = useState<File | null>(null);
  const [savingAg, setSavingAg] = useState(false);

  const loadDetails = useCallback(async (residentId: string) => {
    setLoading(true);
    try {
      const [fullDetail, docList, agList] = await Promise.all([
        apiRequest<ResidentDetailResponse>(`/residents/${residentId}`).catch(
          () => null,
        ),
        apiRequest<ResidentDocumentItem[]>(
          `/residents/${residentId}/documents`,
        ).catch(() => []),
        apiRequest<ResidentAgreementItem[]>(
          `/residents/${residentId}/agreements`,
        ).catch(() => []),
      ]);
      setDetail(fullDetail);
      setDocs(docList);
      setAgreements(agList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!resident) return;
    const id = setTimeout(() => {
      void loadDetails(resident.id);
    }, 0);
    return () => clearTimeout(id);
  }, [resident, loadDetails]);

  async function registerAttachment(file: File): Promise<string> {
    const att = await apiRequest<AttachmentItem>('/files/attachments', {
      method: 'POST',
      body: {
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: Math.max(1, file.size),
      },
    });
    return att.id;
  }

  async function handleAddDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!resident || !docType.trim() || !docFile) {
      toast.error('Please enter document type and select a file.');
      return;
    }
    setSavingDoc(true);
    try {
      const attachmentId = await registerAttachment(docFile);
      await apiRequest(`/residents/${resident.id}/documents`, {
        method: 'POST',
        body: {
          documentType: docType.trim().toUpperCase(),
          maskedNumber: maskedNumber.trim() || undefined,
          attachmentId,
        },
      });
      toast.success('KYC document attached');
      setMaskedNumber('');
      setDocFile(null);
      await loadDetails(resident.id);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to attach KYC document'));
    } finally {
      setSavingDoc(false);
    }
  }

  async function handleVerifyDoc(docId: string) {
    if (!resident) return;
    setVerifyingId(docId);
    try {
      await apiRequest(`/residents/documents/${docId}/verify`, {
        method: 'PATCH',
      });
      toast.success('KYC document verified');
      await loadDetails(resident.id);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to verify document'));
    } finally {
      setVerifyingId(null);
    }
  }

  async function handleCreateAgreement(e: React.FormEvent) {
    e.preventDefault();
    if (!resident || !agStartDate) return;
    setSavingAg(true);
    try {
      let attachmentId: string | undefined;
      if (agFile) {
        attachmentId = await registerAttachment(agFile);
      }
      await apiRequest(`/residents/${resident.id}/agreements`, {
        method: 'POST',
        body: {
          startDate: agStartDate,
          endDate: agEndDate || undefined,
          attachmentId,
        },
      });
      toast.success('Agreement version created');
      setAgEndDate('');
      setAgFile(null);
      await loadDetails(resident.id);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create agreement'));
    } finally {
      setSavingAg(false);
    }
  }

  return (
    <Sheet
      open={Boolean(resident)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{resident?.full_name ?? 'Resident Profile'}</SheetTitle>
          <SheetDescription>
            {resident?.phone} {resident?.email ? `• ${resident.email}` : ''}
          </SheetDescription>
        </SheetHeader>

        {resident && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detail?.status ?? resident.status} />
              {(detail?.bed_number || resident.bed_number) && (
                <Badge variant="outline">
                  Room {detail?.room_number ?? resident.room_number} • Bed{' '}
                  {detail?.bed_number ?? resident.bed_number}
                </Badge>
              )}
            </div>

            <Tabs defaultValue="profile" className="space-y-4">
              <TabsList className="w-full">
                <TabsTrigger value="profile" className="flex-1">
                  Profile &amp; History
                </TabsTrigger>
                <TabsTrigger value="kyc" className="flex-1">
                  KYC ({docs.length})
                </TabsTrigger>
                <TabsTrigger value="agreements" className="flex-1">
                  Agreements ({agreements.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="space-y-4">
                {loading && !detail ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 text-xs">
                      <div>
                        <p className="text-slate-500">Full Name</p>
                        <p className="font-medium text-slate-900">
                          {detail?.full_name ?? resident.full_name}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Phone</p>
                        <p className="font-mono font-medium text-slate-900">
                          {detail?.phone ?? resident.phone}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Email</p>
                        <p className="font-medium text-slate-900">
                          {detail?.email || resident.email || '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Occupation</p>
                        <p className="font-medium text-slate-900">
                          {detail?.occupation || resident.occupation || '—'}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-slate-500">Employer / College</p>
                        <p className="font-medium text-slate-900">
                          {detail?.employer_or_college ||
                            resident.employer_or_college ||
                            '—'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Status History
                      </p>
                      {(detail?.status_history ?? []).length === 0 ? (
                        <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
                          No status changes recorded yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {(detail?.status_history ?? []).map((h, idx) => (
                            <div
                              key={h.id ?? idx}
                              className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono font-semibold text-slate-800">
                                  {h.old_status ? `${h.old_status} → ` : ''}
                                  {h.new_status ?? h.status ?? 'UPDATED'}
                                </span>
                                <span className="text-slate-400">
                                  {h.created_at
                                    ? formatDateTime(h.created_at)
                                    : ''}
                                </span>
                              </div>
                              {h.reason && (
                                <p className="mt-1 text-slate-600">{h.reason}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </TabsContent>

              <TabsContent value="kyc" className="space-y-4">
                <form
                  onSubmit={handleAddDocument}
                  className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <p className="text-xs font-semibold text-slate-700">
                    Attach KYC Document
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="kycType" className="text-xs">
                        Document Type
                      </Label>
                      <Input
                        id="kycType"
                        placeholder="AADHAAR / PAN"
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="kycMask" className="text-xs">
                        Masked Number
                      </Label>
                      <Input
                        id="kycMask"
                        placeholder="XXXX-XXXX-4321"
                        value={maskedNumber}
                        onChange={(e) => setMaskedNumber(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="kycFile" className="text-xs">
                      Document File
                    </Label>
                    <Input
                      id="kycFile"
                      type="file"
                      onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                      required
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingDoc}>
                    {savingDoc ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Upload &amp; Attach
                  </Button>
                </form>

                {loading ? (
                  <Skeleton className="h-24 w-full" />
                ) : docs.length === 0 ? (
                  <p className="text-center text-xs text-slate-500">
                    No KYC documents uploaded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {docs.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2 font-semibold text-slate-900">
                            <FileText className="h-3.5 w-3.5 text-slate-500" />
                            <span>{d.document_type}</span>
                            {d.masked_number && (
                              <span className="font-mono font-normal text-slate-500">
                                {d.masked_number}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Uploaded {formatDateTime(d.created_at)}
                          </p>
                        </div>
                        {d.verified_at ? (
                          <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                            <CheckCircle2 className="mr-1 h-3 w-3" />
                            Verified
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={verifyingId === d.id}
                            onClick={() => void handleVerifyDoc(d.id)}
                          >
                            {verifyingId === d.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <>
                                <ShieldCheck className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                                Verify
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="agreements" className="space-y-4">
                <form
                  onSubmit={handleCreateAgreement}
                  className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <p className="text-xs font-semibold text-slate-700">
                    New Versioned Agreement
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="agStart" className="text-xs">
                        Start Date
                      </Label>
                      <Input
                        id="agStart"
                        type="date"
                        value={agStartDate}
                        onChange={(e) => setAgStartDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="agEnd" className="text-xs">
                        End Date (optional)
                      </Label>
                      <Input
                        id="agEnd"
                        type="date"
                        value={agEndDate}
                        onChange={(e) => setAgEndDate(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="agFile" className="text-xs">
                      Signed Agreement PDF (optional)
                    </Label>
                    <Input
                      id="agFile"
                      type="file"
                      onChange={(e) => setAgFile(e.target.files?.[0] ?? null)}
                    />
                  </div>
                  <Button type="submit" size="sm" disabled={savingAg}>
                    {savingAg ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Create Agreement
                  </Button>
                </form>

                {loading ? (
                  <Skeleton className="h-24 w-full" />
                ) : agreements.length === 0 ? (
                  <p className="text-center text-xs text-slate-500">
                    No agreements recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {agreements.map((ag) => (
                      <div
                        key={ag.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            Version {ag.version}
                          </div>
                          <div className="text-slate-500">
                            {ag.start_date?.slice(0, 10)} →{' '}
                            {ag.end_date ? ag.end_date.slice(0, 10) : 'Open-ended'}
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(ag.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
