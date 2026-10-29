import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, query, where, doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useBilling } from '../contexts/BillingContext';
import { Invoice, Payment, Customer } from '../types';
import {
  CompanyFilterOption,
  DatePresetOption,
  DateRange,
  getDateRangeForPreset,
  filterInvoices,
  calculateBusinessOverviewKPIs,
  calculateGstTaxTreatments,
  calculateHsnSacSummary,
  buildInvoiceTaxRows,
  calculateReceivablesReport,
  calculateMonthlyTrends,
  calculateCustomerAnalytics,
  normalizeCompanyId,
} from '../utils/reportCalculations';

export interface UseAdvancedReportsDataReturn {
  // Filters & Controls
  companyFilter: CompanyFilterOption;
  setCompanyFilter: (opt: CompanyFilterOption) => void;
  datePreset: DatePresetOption;
  setDatePreset: (preset: DatePresetOption) => void;
  customStartDate: string;
  setCustomStartDate: (d: string) => void;
  customEndDate: string;
  setCustomEndDate: (d: string) => void;
  dateRange: DateRange;
  resetFilters: () => void;

  // Status
  isLoading: boolean;
  error: string | null;
  authRestrictions: {
    sjemRestricted: boolean;
    mntsRestricted: boolean;
    warningMessage?: string;
  };

  // Raw & Filtered Sets
  rawInvoices: Invoice[];
  rawPayments: Payment[];
  eligibleInvoices: Invoice[];
  draftInvoices: Invoice[];
  cancelledInvoices: Invoice[];
  customers: Customer[];

  // Computed Reports Data
  kpis: ReturnType<typeof calculateBusinessOverviewKPIs>;
  gstTreatments: ReturnType<typeof calculateGstTaxTreatments>;
  hsnSummary: ReturnType<typeof calculateHsnSacSummary>;
  invoiceTaxRows: ReturnType<typeof buildInvoiceTaxRows>;
  receivablesReport: ReturnType<typeof calculateReceivablesReport>;
  monthlyTrends: ReturnType<typeof calculateMonthlyTrends>;
  customerAnalytics: ReturnType<typeof calculateCustomerAnalytics>;
}

export function useAdvancedReportsData(): UseAdvancedReportsDataReturn {
  const { user } = useAuth();
  const {
    activeCompanyId,
    invoices: activeContextInvoices,
    payments: activeContextPayments,
    customers,
  } = useBilling();

  // Filter States
  const [companyFilter, setCompanyFilter] = useState<CompanyFilterOption>('all');
  const [datePreset, setDatePreset] = useState<DatePresetOption>('current_fy');
  const [customStartDate, setCustomStartDate] = useState<string>('2026-04-01');
  const [customEndDate, setCustomEndDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  // Firestore listeners data for SJEM and MNTS
  const [sjemInvoices, setSjemInvoices] = useState<Invoice[]>([]);
  const [mntsInvoices, setMntsInvoices] = useState<Invoice[]>([]);
  const [sjemPayments, setSjemPayments] = useState<Payment[]>([]);
  const [mntsPayments, setMntsPayments] = useState<Payment[]>([]);

  const [isSjemLoading, setIsSjemLoading] = useState<boolean>(true);
  const [isMntsLoading, setIsMntsLoading] = useState<boolean>(true);

  const [sjemRestricted, setSjemRestricted] = useState<boolean>(false);
  const [mntsRestricted, setMntsRestricted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Derive active date range based on preset and custom dates
  const dateRange = useMemo<DateRange>(() => {
    return getDateRangeForPreset(datePreset, customStartDate, customEndDate);
  }, [datePreset, customStartDate, customEndDate]);

  // Synchronize with active context if active company data is already loaded
  useEffect(() => {
    if (activeCompanyId === 'sjem' && activeContextInvoices.length > 0) {
      setSjemInvoices(activeContextInvoices);
      setIsSjemLoading(false);
    } else if (activeCompanyId === 'mnts' && activeContextInvoices.length > 0) {
      setMntsInvoices(activeContextInvoices);
      setIsMntsLoading(false);
    }

    if (activeCompanyId === 'sjem' && activeContextPayments.length > 0) {
      setSjemPayments(activeContextPayments);
    } else if (activeCompanyId === 'mnts' && activeContextPayments.length > 0) {
      setMntsPayments(activeContextPayments);
    }
  }, [activeCompanyId, activeContextInvoices, activeContextPayments]);

  // Dedicated multi-company Firestore subscriptions
  useEffect(() => {
    if (!user) {
      setIsSjemLoading(false);
      setIsMntsLoading(false);
      return;
    }

    let unsubSjemInvoices: (() => void) | null = null;
    let unsubSjemPayments: (() => void) | null = null;
    let unsubMntsInvoices: (() => void) | null = null;
    let unsubMntsPayments: (() => void) | null = null;

    // 1. Subscribe to SJEM Invoices
    try {
      const sjemInvQuery = query(
        collection(db, 'invoices'),
        where('companyId', '==', 'sjem')
      );
      unsubSjemInvoices = onSnapshot(
        sjemInvQuery,
        (snap) => {
          const loaded: Invoice[] = [];
          snap.forEach((d) => {
            loaded.push({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) });
          });

          // Check legacy SJEM invoice
          const legacyInvId = 'inv-mvm36scw-a5e3b008-26ca-425a-b93e-b50880df39a6';
          if (!loaded.some((inv) => inv.id === legacyInvId)) {
            getDoc(doc(db, 'invoices', legacyInvId))
              .then((snapDoc) => {
                if (snapDoc.exists()) {
                  const data = snapDoc.data() as Invoice;
                  if (!data.companyId || data.companyId === 'sjem') {
                    setSjemInvoices((prev) => {
                      if (prev.some((inv) => inv.id === legacyInvId)) return prev;
                      return [...prev, { ...data, id: snapDoc.id, companyId: 'sjem' }];
                    });
                  }
                }
              })
              .catch(() => {});
          }

          setSjemInvoices(loaded);
          setIsSjemLoading(false);
          setSjemRestricted(false);
        },
        (err) => {
          console.warn('[Reports] SJEM invoices permission/sync error:', err);
          setSjemRestricted(true);
          setIsSjemLoading(false);
        }
      );
    } catch (e: any) {
      console.warn('[Reports] Error setting up SJEM invoices listener:', e);
      setIsSjemLoading(false);
    }

    // 2. Subscribe to SJEM Payments
    try {
      const sjemPmtQuery = query(
        collection(db, 'payments'),
        where('companyId', '==', 'sjem')
      );
      unsubSjemPayments = onSnapshot(
        sjemPmtQuery,
        (snap) => {
          const loaded: Payment[] = [];
          snap.forEach((d) => {
            loaded.push({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) });
          });
          setSjemPayments(loaded);
        },
        (err) => {
          console.warn('[Reports] SJEM payments sync error:', err);
        }
      );
    } catch (e) {
      // ignore
    }

    // 3. Subscribe to MNTS Invoices
    try {
      const mntsInvQuery = query(
        collection(db, 'invoices'),
        where('companyId', '==', 'mnts')
      );
      unsubMntsInvoices = onSnapshot(
        mntsInvQuery,
        (snap) => {
          const loaded: Invoice[] = [];
          snap.forEach((d) => {
            loaded.push({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) });
          });
          setMntsInvoices(loaded);
          setIsMntsLoading(false);
          setMntsRestricted(false);
        },
        (err) => {
          console.warn('[Reports] MNTS invoices permission/sync error:', err);
          setMntsRestricted(true);
          setIsMntsLoading(false);
        }
      );
    } catch (e: any) {
      console.warn('[Reports] Error setting up MNTS invoices listener:', e);
      setIsMntsLoading(false);
    }

    // 4. Subscribe to MNTS Payments
    try {
      const mntsPmtQuery = query(
        collection(db, 'payments'),
        where('companyId', '==', 'mnts')
      );
      unsubMntsPayments = onSnapshot(
        mntsPmtQuery,
        (snap) => {
          const loaded: Payment[] = [];
          snap.forEach((d) => {
            loaded.push({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) });
          });
          setMntsPayments(loaded);
        },
        (err) => {
          console.warn('[Reports] MNTS payments sync error:', err);
        }
      );
    } catch (e) {
      // ignore
    }

    return () => {
      if (unsubSjemInvoices) unsubSjemInvoices();
      if (unsubSjemPayments) unsubSjemPayments();
      if (unsubMntsInvoices) unsubMntsInvoices();
      if (unsubMntsPayments) unsubMntsPayments();
    };
  }, [user]);

  // Merge raw invoices and deduplicate by ID to guarantee zero double counting
  const rawInvoices = useMemo<Invoice[]>(() => {
    const map = new Map<string, Invoice>();
    for (const inv of sjemInvoices) {
      map.set(inv.id, { ...inv, companyId: 'sjem' });
    }
    for (const inv of mntsInvoices) {
      map.set(inv.id, { ...inv, companyId: 'mnts' });
    }
    return Array.from(map.values());
  }, [sjemInvoices, mntsInvoices]);

  // Merge raw payments and deduplicate by ID, incorporating activeContextPayments as immediate baseline
  const rawPayments = useMemo<Payment[]>(() => {
    const map = new Map<string, Payment>();
    for (const p of activeContextPayments) {
      const comp = normalizeCompanyId(p.companyId || (activeCompanyId === 'mnts' ? 'mnts' : 'sjem'));
      map.set(p.id, { ...p, companyId: comp });
    }
    for (const p of sjemPayments) {
      map.set(p.id, { ...p, companyId: 'sjem' });
    }
    for (const p of mntsPayments) {
      map.set(p.id, { ...p, companyId: 'mnts' });
    }
    return Array.from(map.values());
  }, [activeContextPayments, activeCompanyId, sjemPayments, mntsPayments]);

  // Filter invoices strictly according to company selector and date range
  const { eligibleInvoices, draftInvoices, cancelledInvoices } = useMemo(() => {
    return filterInvoices({
      invoices: rawInvoices,
      companyFilter,
      dateRange,
    });
  }, [rawInvoices, companyFilter, dateRange]);

  // Compute Business Overview KPIs
  const kpis = useMemo(() => {
    return calculateBusinessOverviewKPIs({
      eligibleInvoices,
      draftInvoices,
      payments: rawPayments,
    });
  }, [eligibleInvoices, draftInvoices, rawPayments]);

  // Compute GST Tax Treatment Breakdown
  const gstTreatments = useMemo(() => {
    return calculateGstTaxTreatments(eligibleInvoices);
  }, [eligibleInvoices]);

  // Compute HSN/SAC Summary
  const hsnSummary = useMemo(() => {
    return calculateHsnSacSummary(eligibleInvoices);
  }, [eligibleInvoices]);

  // Compute Detailed Invoice Tax Rows
  const invoiceTaxRows = useMemo(() => {
    return buildInvoiceTaxRows(eligibleInvoices);
  }, [eligibleInvoices]);

  // Compute Receivables & Ageing Report
  const receivablesReport = useMemo(() => {
    return calculateReceivablesReport({
      invoices: eligibleInvoices,
      payments: rawPayments,
      referenceDate: new Date().toISOString().slice(0, 10),
      defaultDueDays: 15,
    });
  }, [eligibleInvoices, rawPayments]);

  // Compute Monthly Trends
  const monthlyTrends = useMemo(() => {
    return calculateMonthlyTrends({
      invoices: eligibleInvoices,
      payments: rawPayments,
      range: dateRange,
    });
  }, [eligibleInvoices, rawPayments, dateRange]);

  // Compute Customer Analytics
  const customerAnalytics = useMemo(() => {
    return calculateCustomerAnalytics({
      invoices: eligibleInvoices,
      payments: rawPayments,
      customers,
      referenceDate: new Date().toISOString().slice(0, 10),
    });
  }, [eligibleInvoices, rawPayments, customers]);

  const resetFilters = () => {
    setCompanyFilter('all');
    setDatePreset('current_fy');
    setCustomStartDate('2026-04-01');
    setCustomEndDate(new Date().toISOString().slice(0, 10));
  };

  const isLoading = isSjemLoading || isMntsLoading;

  let warningMessage: string | undefined;
  if (sjemRestricted && mntsRestricted) {
    warningMessage = 'You do not currently have authorized access to view company records.';
  } else if (mntsRestricted && companyFilter === 'all') {
    warningMessage = 'You do not have access to M N TRADING AND SERVICES (MNTS). Showing SAI JYOTHI EARTH MOVERS (SJEM) records only.';
  } else if (sjemRestricted && companyFilter === 'all') {
    warningMessage = 'You do not have access to SAI JYOTHI EARTH MOVERS (SJEM). Showing M N TRADING AND SERVICES (MNTS) records only.';
  }

  return {
    companyFilter,
    setCompanyFilter,
    datePreset,
    setDatePreset,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    dateRange,
    resetFilters,
    isLoading,
    error: errorMessage,
    authRestrictions: {
      sjemRestricted,
      mntsRestricted,
      warningMessage,
    },
    rawInvoices,
    rawPayments,
    eligibleInvoices,
    draftInvoices,
    cancelledInvoices,
    customers,
    kpis,
    gstTreatments,
    hsnSummary,
    invoiceTaxRows,
    receivablesReport,
    monthlyTrends,
    customerAnalytics,
  };
}

