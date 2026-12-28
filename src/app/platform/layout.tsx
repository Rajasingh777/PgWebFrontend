'use client';

import React from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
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

export default function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isPlatformUser, isLoading } = useAuth();

  return (
    <AppShell>
      {!isLoading && !isPlatformUser ? (
        <div className="mx-auto max-w-lg py-12">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 text-amber-600">
                <ShieldAlert className="h-5 w-5" />
                <CardTitle>Platform Access Required</CardTitle>
              </div>
              <CardDescription>
                This section is restricted to Root Platform administrators.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/org" className={buttonVariants()}>
                Go to Organization Workspace
              </Link>
            </CardContent>
          </Card>
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}
