'use client';

import React from 'react';
import Link from 'next/link';
import { Building2 } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { useAuth } from '@/contexts/auth-context';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function OrgLayout({ children }: { children: React.ReactNode }) {
  const { hasActiveOrgContext, isPlatformUser, isLoading } = useAuth();

  return (
    <AppShell>
      {!isLoading && !hasActiveOrgContext ? (
        <div className="mx-auto max-w-lg py-12">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 text-slate-800">
                <Building2 className="h-5 w-5" />
                <CardTitle>No Active Organization</CardTitle>
              </div>
              <CardDescription>
                Your account does not belong to any active organization yet.
                Contact your organization owner or platform administrator to be
                added.
              </CardDescription>
            </CardHeader>
            {isPlatformUser && (
              <CardContent>
                <Link href="/platform" className={buttonVariants()}>
                  Go to Platform Dashboard
                </Link>
              </CardContent>
            )}
          </Card>
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}
