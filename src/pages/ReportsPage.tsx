import React, { useState } from 'react';
import { useAdvancedReportsData } from '../hooks/useAdvancedReportsData';
import { ReportsHeaderFilters } from '../components/reports/ReportsHeaderFilters';
import { ReportsOverviewTab } from '../components/reports/ReportsOverviewTab';
import { ReportsGstTab } from '../components/reports/ReportsGstTab';
import { ReportsReceivablesTab } from '../components/reports/ReportsReceivablesTab';
import { ReportsMonthlyTrendsTab } from '../components/reports/ReportsMonthlyTrendsTab';
import { ReportsCustomerAnalysisTab } from '../components/reports/ReportsCustomerAnalysisTab';
import { ReportsExportCenterTab } from '../components/reports/ReportsExportCenterTab';
import { exportCompleteExcelWorkbook } from '../utils/reportExports';
import { 
  LayoutDashboard, 
  Receipt, 
  Clock, 
  TrendingUp, 
  Users, 
  FileSpreadsheet, 
  Loader2,
  AlertCircle
} from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'gst' | 'receivables' | 'trends' | 'customers' | 'exports'>('overview');

  const {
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
    error,
    authRestrictions,
    eligibleInvoices,
    draftInvoices,
    rawPayments,
    kpis,
    gstTreatments,
    hsnSummary,
    invoiceTaxRows,
    receivablesReport,
    monthlyTrends,
    customerAnalytics,
  } = useAdvancedReportsData();

  const handleExportMaster = () => {
    exportCompleteExcelWorkbook({
      kpis,
      treatments: gstTreatments,
      hsnItems: hsnSummary,
      taxRows: invoiceTaxRows,
      receivables: receivablesReport.receivables,
      payments: rawPayments,
      customers: customerAnalytics,
      trends: monthlyTrends,
      companyFilter,
      range: dateRange,
    });
  };

  const navTabs = [
    { id: 'overview', label: 'Business Overview & KPIs', icon: LayoutDashboard },
    { id: 'gst', label: 'GST Reports & GSTR-1', icon: Receipt },
    { id: 'receivables', label: 'Receivables & Ageing', icon: Clock },
    { id: 'trends', label: 'Monthly Trends', icon: TrendingUp },
    { id: 'customers', label: 'Customer Analytics', icon: Users },
    { id: 'exports', label: 'Export Center', icon: FileSpreadsheet },
  ] as const;

  return (
    <div className="space-y-6 pb-16">
      {/* Global Header & Multi-Company Filter Controls */}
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
        resetFilters={resetFilters}
        onExportMasterExcel={handleExportMaster}
        authWarning={authRestrictions.warningMessage}
        activeTab={activeTab}
      />

      {/* Tabs Navigation Bar */}
      <div className="no-print bg-white p-1.5 rounded-2xl border border-neutral-200/80 shadow-xs flex overflow-x-auto gap-1">
        {navTabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 px-3.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'bg-amber-600 text-white shadow-xs font-black'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-3 bg-white rounded-2xl border border-neutral-200/80 shadow-xs">
          <Loader2 className="w-8 h-8 text-amber-600 animate-spin" />
          <p className="text-xs font-semibold text-neutral-600">
            Synchronizing multi-company ledger records from Firestore...
          </p>
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-rose-200 shadow-xs space-y-2">
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <p className="text-sm font-bold text-neutral-900">Error Loading Financial Reports</p>
          <p className="text-xs text-neutral-500">{error}</p>
        </div>
      ) : (
        /* Tab Content Area */
        <div>
          {activeTab === 'overview' && (
            <ReportsOverviewTab
              kpis={kpis}
              companyFilter={companyFilter}
              dateRange={dateRange}
              onNavigateToTab={(tabId) => setActiveTab(tabId as any)}
            />
          )}

          {activeTab === 'gst' && (
            <ReportsGstTab
              treatments={gstTreatments}
              hsnSummary={hsnSummary}
              invoiceTaxRows={invoiceTaxRows}
              companyFilter={companyFilter}
              dateRange={dateRange}
            />
          )}

          {activeTab === 'receivables' && (
            <ReportsReceivablesTab
              receivables={receivablesReport.receivables}
              ageingBuckets={receivablesReport.ageingBuckets}
              totalOutstanding={receivablesReport.totalOutstanding}
              totalOverdue={receivablesReport.totalOverdue}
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
              treatments={gstTreatments}
              hsnSummary={hsnSummary}
              invoiceTaxRows={invoiceTaxRows}
              receivables={receivablesReport.receivables}
              payments={rawPayments}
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
