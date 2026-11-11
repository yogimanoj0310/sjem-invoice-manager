import React, { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useCompany } from '../contexts/CompanyContext';
import { useBilling } from '../contexts/BillingContext';
import { useToast } from '../contexts/ToastContext';
import { Invoice, Payment, Customer } from '../types';
import {
  CompanyFilterOption,
  DatePresetOption,
  getDateRangeForPreset,
  filterInvoices,
  isDateWithinRange,
  normalizeCompanyId,
  calculateBusinessOverviewKPIs,
  calculateGstTaxTreatments,
  calculateHsnSacSummary,
  buildInvoiceTaxRows,
  calculateReceivablesReport,
  calculateMonthlyTrends,
  calculateCustomerAnalytics,
} from '../utils/reportCalculations';
import { exportCompleteExcelWorkbook } from '../utils/reportExports';
import { ReportsHeaderFilters } from '../components/reports/ReportsHeaderFilters';
import { ReportsOverviewTab } from '../components/reports/ReportsOverviewTab';
import { ReportsGstTab } from '../components/reports/ReportsGstTab';
import { ReportsReceivablesTab } from '../components/reports/ReportsReceivablesTab';
import { ReportsMonthlyTrendsTab } from '../components/reports/ReportsMonthlyTrendsTab';
import { ReportsCustomerAnalysisTab } from '../components/reports/ReportsCustomerAnalysisTab';
import { ReportsExportCenterTab } from '../components/reports/ReportsExportCenterTab';
import {
  LayoutDashboard,
  Receipt,
  Clock,
  TrendingUp,
  Users,
  FileSpreadsheet,
  Loader2,
} from 'lucide-react';

type ReportTabId = 'overview' | 'gst' | 'receivables' | 'trends' | 'customers' | 'exports';

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { activeCompanyId } = useCompany();
  const {
    invoices: contextInvoices,
    payments: contextPayments,
    customers: contextCustomers,
    companyDetails,
  } = useBilling();
  const { showToast } = useToast();

  // Filter State
  const [companyFilter, setCompanyFilter] = useState<CompanyFilterOption>('all');
  const [datePreset, setDatePreset] = useState<DatePresetOption>('current_fy');
  const [customStartDate, setCustomStartDate] = useState<string>('2026-04-01');
  const [customEndDate, setCustomEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [activeTab, setActiveTab] = useState<ReportTabId>('overview');

  // Raw Firestore Records across all companies
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);
  const [allPayments, setAllPayments] = useState<Payment[]>([]);
  const [allCustomers, setAllCustomers] = useState<Customer[]>([]);
  const [isLoadingMultiCompany, setIsLoadingMultiCompany] = useState<boolean>(true);
  const [authWarning, setAuthWarning] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!user) {
      setIsLoadingMultiCompany(false);
      return;
    }

    setIsLoadingMultiCompany(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 3) {
        setIsLoadingMultiCompany(false);
      }
    };

    const unsubInvoices = onSnapshot(
      collection(db, 'invoices'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Invoice), id: d.id }));
        setAllInvoices(list);
        markLoaded();
      },
      (err) => {
        console.warn('Multi-company invoices subscription fallback:', err);
        setAuthWarning(
          'Showing active company records. Full cross-company query fell back to active workspace.'
        );
        setAllInvoices(contextInvoices);
        markLoaded();
      }
    );

    const unsubPayments = onSnapshot(
      collection(db, 'payments'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Payment), id: d.id }));
        setAllPayments(list);
        markLoaded();
      },
      (err) => {
        console.warn('Multi-company payments subscription fallback:', err);
        setAllPayments(contextPayments);
        markLoaded();
      }
    );

    const unsubCustomers = onSnapshot(
      collection(db, 'customers'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Customer), id: d.id }));
        setAllCustomers(list);
        markLoaded();
      },
      (err) => {
        console.warn('Multi-company customers subscription fallback:', err);
        setAllCustomers(contextCustomers);
        markLoaded();
      }
    );

    return () => {
      unsubInvoices();
      unsubPayments();
      unsubCustomers();
    };
  }, [user, contextInvoices, contextPayments, contextCustomers]);

  const effectiveInvoices = allInvoices.length > 0 ? allInvoices : contextInvoices;
  const effectivePayments = allPayments.length > 0 ? allPayments : contextPayments;
  const effectiveCustomers = allCustomers.length > 0 ? allCustomers : contextCustomers;

  const dateRange = useMemo(() => {
    return getDateRangeForPreset(datePreset, customStartDate, customEndDate);
  }, [datePreset, customStartDate, customEndDate]);

  const { eligibleInvoices, draftInvoices } = useMemo(() => {
    return filterInvoices({
      invoices: effectiveInvoices,
      companyFilter,
      dateRange,
    });
  }, [effectiveInvoices, companyFilter, dateRange]);

  const companyPaymentsAllDates = useMemo(() => {
    if (companyFilter === 'all') return effectivePayments;
    return effectivePayments.filter((p) => normalizeCompanyId(p.companyId) === companyFilter);
  }, [effectivePayments, companyFilter]);

  const periodFilteredPayments = useMemo(() => {
    return companyPaymentsAllDates.filter((p) => isDateWithinRange(p.paymentDate, dateRange));
  }, [companyPaymentsAllDates, dateRange]);

  const kpis = useMemo(() => {
    return calculateBusinessOverviewKPIs({
      eligibleInvoices,
      draftInvoices,
      payments: companyPaymentsAllDates,
    });
  }, [eligibleInvoices, draftInvoices, companyPaymentsAllDates]);

  const { treatments, hsnSummary, invoiceTaxRows } = useMemo(() => {
    return {
      treatments: calculateGstTaxTreatments(eligibleInvoices),
      hsnSummary: calculateHsnSacSummary(eligibleInvoices),
      invoiceTaxRows: buildInvoiceTaxRows(eligibleInvoices),
    };
  }, [eligibleInvoices]);

  const { receivables, ageingBuckets, totalOutstanding, totalOverdue } = useMemo(() => {
    return calculateReceivablesReport({
      invoices: eligibleInvoices,
      payments: companyPaymentsAllDates,
    });
  }, [eligibleInvoices, companyPaymentsAllDates]);

  const monthlyTrends = useMemo(() => {
    return calculateMonthlyTrends({
      invoices: eligibleInvoices,
      payments: periodFilteredPayments,
      range: dateRange,
    });
  }, [eligibleInvoices, periodFilteredPayments, dateRange]);

  const customerAnalytics = useMemo(() => {
    return calculateCustomerAnalytics({
      invoices: eligibleInvoices,
      payments: companyPaymentsAllDates,
      customers: effectiveCustomers,
    });
  }, [eligibleInvoices, companyPaymentsAllDates, effectiveCustomers]);

  const handleResetFilters = () => {
    setCompanyFilter('all');
    setDatePreset('current_fy');
    showToast('Filters reset to Both Companies & Current Financial Year', 'info');
  };

  const handleExportMasterExcel = () => {
    try {
      exportCompleteExcelWorkbook({
        kpis,
        treatments,
        hsnItems: hsnSummary,
        taxRows: invoiceTaxRows,
        receivables,
        payments: periodFilteredPayments,
        customers: customerAnalytics,
        trends: monthlyTrends,
        companyFilter,
        range: dateRange,
      });
      showToast('Master 8-sheet Excel workbook (.xlsx) downloaded!', 'success');
    } catch (err: any) {
      console.error('Excel export failed:', err);
      showToast('Failed to generate Excel workbook', 'error');
    }
  };

  const tabs: { id: ReportTabId; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'overview', label: 'Business Overview', icon: LayoutDashboard },
    { id: 'gst', label: 'GST & Tax (GSTR-1)', icon: Receipt },
    { id: 'receivables', label: 'Receivables & Ageing', icon: Clock },
    { id: 'trends', label: 'Monthly Trends', icon: TrendingUp },
    { id: 'customers', label: 'Customer Analysis', icon: Users },
    { id: 'exports', label: 'Export Center', icon: FileSpreadsheet },
  ];

  return (
    <div className="space-y-5 pb-10">
      {/* Top Filters & Actions Header */}
      <ReportsHeaderFilters
        companyFilter={companyFilter}
        setCompanyFilter={setCompanyFilter}
        datePreset={datePreset}
        setDatePreset={setDatePreset}
        customStartDate={customStartDate}
        setCustomStartDate={setCustomStartDate}
        customEndDate={customEndDate}
        setCustomEndDate={setCustomEndDate}
        dateRange={dateRange}
        resetFilters={handleResetFilters}
        onExportMasterExcel={handleExportMasterExcel}
        authWarning={authWarning}
        activeTab={activeTab}
      />

      {/* Print-Only Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-xl font-black uppercase text-slate-900">
              {companyFilter === 'all'
                ? 'Combined Financial Report: SJEM & MNTS'
                : companyFilter === 'mnts'
                ? 'Financial Report: MANikanta Earth Movers (MNTS)'
                : `Financial Report: ${companyDetails.name} (SJEM)`}
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Reporting Period: {dateRange.label} ({dateRange.startDate} to {dateRange.endDate})
            </p>
          </div>
          <div className="text-right text-xs text-slate-500 font-mono">
            <p>Generated: {new Date().toLocaleDateString('en-IN')}</p>
            <p>Module: {tabs.find((t) => t.id === activeTab)?.label}</p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-1 bg-white p-1.5 rounded-xl border border-slate-200/90 shadow-2xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {isLoadingMultiCompany ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
          <p className="text-xs font-medium">Computing multi-company financial statements...</p>
        </div>
      ) : (
        <div>
          {activeTab === 'overview' && (
            <ReportsOverviewTab
              kpis={kpis}
              companyFilter={companyFilter}
              dateRange={dateRange}
              onNavigateToTab={(tabId) => setActiveTab(tabId as ReportTabId)}
            />
          )}

          {activeTab === 'gst' && (
            <ReportsGstTab
              treatments={treatments}
              hsnSummary={hsnSummary}
              invoiceTaxRows={invoiceTaxRows}
              companyFilter={companyFilter}
              dateRange={dateRange}
            />
          )}

          {activeTab === 'receivables' && (
            <ReportsReceivablesTab
              receivables={receivables}
              ageingBuckets={ageingBuckets}
              totalOutstanding={totalOutstanding}
              totalOverdue={totalOverdue}
              companyFilter={companyFilter}
              dateRange={dateRange}
            />
          )}

          {activeTab === 'trends' && (
            <ReportsMonthlyTrendsTab
              monthlyTrends={monthlyTrends}
              companyFilter={companyFilter}
              dateRange={dateRange}
            />
          )}

          {activeTab === 'customers' && (
            <ReportsCustomerAnalysisTab
              customers={customerAnalytics}
              companyFilter={companyFilter}
              dateRange={dateRange}
            />
          )}

          {activeTab === 'exports' && (
            <ReportsExportCenterTab
              kpis={kpis}
              treatments={treatments}
              hsnSummary={hsnSummary}
              invoiceTaxRows={invoiceTaxRows}
              receivables={receivables}
              payments={periodFilteredPayments}
              customers={customerAnalytics}
              monthlyTrends={monthlyTrends}
              companyFilter={companyFilter}
              dateRange={dateRange}
            />
          )}
        </div>
      )}
    </div>
  );
};
