'use client';

import React from 'react';
import { PageHeader } from '@/components/shared-ui';
import { SystemHealthMonitor } from '@/components/platform/system-health-monitor';

export default function PlatformHealthPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="System & API Health"
        description="Inspect live status, latency, and endpoint availability across all StaySphere backend modules."
      />
      <SystemHealthMonitor />
    </div>
  );
}
