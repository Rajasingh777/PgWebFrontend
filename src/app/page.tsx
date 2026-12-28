'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { Building2, Loader2 } from 'lucide-react';

export default function HomePage() {
  const router = useRouter();
  const { isLoading, isAuthenticated, isPlatformUser, memberships } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (isPlatformUser) {
      router.replace('/platform');
      return;
    }
    if (memberships.length > 0) {
      router.replace('/org');
      return;
    }
    router.replace('/org');
  }, [isLoading, isAuthenticated, isPlatformUser, memberships, router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
        <Building2 className="h-5 w-5" />
      </div>
      <div className="flex items-center gap-2 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading StaySphere workspace...</span>
      </div>
    </div>
  );
}
