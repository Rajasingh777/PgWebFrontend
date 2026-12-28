'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { apiRequest } from '@/lib/api-client';
import type { MetadataOptions } from '@/types/api';

const EMPTY_OPTIONS: MetadataOptions = {
  propertyTypes: [],
  propertyStatuses: [],
  roomStatuses: [],
  bedStatuses: [],
  residentStatuses: [],
  bookingStatuses: [],
  allocationStatuses: [],
  billingScopes: [],
  feeFrequencies: [],
  paymentMethods: [],
  depositTxnTypes: [],
  complaintCategories: [],
  complaintPriorities: [],
  complaintStatuses: [],
  gatePassStatuses: [],
  laundryStatuses: [],
  housekeepingStatuses: [],
  mealTypes: [],
  stockTxnTypes: [],
  attendanceStatuses: [],
  meterTypes: [],
  electricitySplitModes: [],
  subscriptionStatuses: [],
  notificationChannels: [],
};

interface MetadataContextValue {
  options: MetadataOptions;
  isLoaded: boolean;
  refreshOptions: () => Promise<void>;
}

const MetadataContext = createContext<MetadataContextValue | undefined>(
  undefined,
);

export function MetadataProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<MetadataOptions>(EMPTY_OPTIONS);
  const [isLoaded, setIsLoaded] = useState(false);

  const refreshOptions = useCallback(async () => {
    try {
      const data = await apiRequest<MetadataOptions>('/metadata/options', {
        requiresAuth: false,
        requiresTenant: false,
      });
      if (data) setOptions(data);
    } catch {
      // Keep empty fallback if backend is unreachable
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void refreshOptions();
    }, 0);
    return () => clearTimeout(id);
  }, [refreshOptions]);

  return (
    <MetadataContext.Provider value={{ options, isLoaded, refreshOptions }}>
      {children}
    </MetadataContext.Provider>
  );
}

export function useMetadata(): MetadataContextValue {
  const ctx = useContext(MetadataContext);
  if (!ctx) {
    throw new Error('useMetadata must be used within a MetadataProvider');
  }
  return ctx;
}
